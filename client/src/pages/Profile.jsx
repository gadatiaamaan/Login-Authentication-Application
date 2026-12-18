import { useCallback, useEffect, useState } from 'react';
import { PASSWORD_MIN, passwordProblem, problems, usernameProblem } from '../../../shared/rules.js';
import { useAuth } from '../auth.jsx';
import { Button, Card, Form } from '../components/ui.jsx';

const formatTime = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function Username({ onDone }) {
  const { user, request, setUser } = useAuth();
  return (
    <Card title="Username">
      <Form
        key={user.username}
        fields={[{
          name: 'username', label: 'Username', defaultValue: user.username, autoComplete: 'off', autoCapitalize: 'none', spellCheck: false,
        }]}
        check={({ username }) => problems({ username: usernameProblem(username) })}
        submitLabel="Save username"
        onSubmit={async (values) => {
          setUser((await request('PATCH', '/account', values)).user);
          onDone('Your username is saved.');
        }}
      />
    </Card>
  );
}

function Password({ onDone }) {
  const { user, request } = useAuth();
  return (
    <Card title="Password">
      <p className="mt-1 text-slate-600 dark:text-slate-400">Changing it signs you out on every other device.</p>
      <Form
        fields={[
          { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password' },
          {
            name: 'newPassword', label: 'New password', type: 'password', autoComplete: 'new-password', hint: `At least ${PASSWORD_MIN} characters.`,
          },
        ]}
        check={({ currentPassword, newPassword }) => problems({
          currentPassword: !currentPassword && 'Enter your password.',
          newPassword: passwordProblem(newPassword, user),
        })}
        submitLabel="Change password"
        onSubmit={async (values) => {
          await request('PUT', '/account/password', values);
          onDone('Your password is changed, and your other devices are signed out.');
        }}
      />
    </Card>
  );
}

function Devices({ version, onDone }) {
  const { request } = useAuth();
  const [sessions, setSessions] = useState(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => request('GET', '/sessions').then(
    (data) => setSessions(data.sessions),
    (error) => setProblem(error.message),
  ), [request]);

  // `version` changes when another part of the page may have ended sessions
  useEffect(() => {
    load();
  }, [load, version]);

  async function end(path, done) {
    setBusy(true);
    setProblem('');
    try {
      await request('DELETE', path);
      onDone(done);
    } catch (error) {
      setProblem(error.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Where you're signed in">
      {!sessions && !problem && <p className="mt-4">Loading…</p>}
      <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
        {sessions?.map(({ id, device, createdAt, lastSeenAt, current }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p className="font-medium">{device}{current && ' (this device)'}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Signed in {formatTime(createdAt)}{!current && `. Last used ${formatTime(lastSeenAt)}`}
              </p>
            </div>
            {!current && (
              <Button kind="plain" disabled={busy} aria-label={`Sign out ${device}, signed in ${formatTime(createdAt)}`} onClick={() => end(`/sessions/${id}`, 'That device is signed out.')}>
                Sign out
              </Button>
            )}
          </li>
        ))}
      </ul>
      {sessions?.length > 2 && (
        <Button kind="plain" disabled={busy} onClick={() => end('/sessions', 'Your other devices are signed out.')}>
          Sign out all other devices
        </Button>
      )}
      <p role="alert" className="mt-3 text-red-700 empty:hidden dark:text-red-400">{problem}</p>
    </Card>
  );
}

function DeleteAccount() {
  const { request, leave } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <Card title="Delete account">
      <p className="mt-1 text-slate-600 dark:text-slate-400">This removes your account for good. It can&apos;t be undone.</p>
      {open ? (
        <Form
          fields={[{ name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password', autoFocus: true }]}
          check={({ password }) => problems({ password: !password && 'Enter your password.' })}
          kind="danger"
          submitLabel="Delete my account"
          onSubmit={async (values) => {
            await request('DELETE', '/account', values);
            leave();
          }}
        >
          <Button kind="plain" onClick={() => setOpen(false)}>Cancel</Button>
        </Form>
      ) : (
        <Button kind="plain" className="mt-5" onClick={() => setOpen(true)}>Delete account</Button>
      )}
    </Card>
  );
}

export default function Profile() {
  const { user } = useAuth();
  const [done, setDone] = useState({ message: '', version: 0 });
  const onDone = useCallback((message) => setDone(({ version }) => ({ message, version: version + 1 })), []);
  return (
    <>
      <h1 className="text-3xl font-bold break-words">{user.username}</h1>
      <p className="mt-2 break-words text-slate-600 dark:text-slate-400">
        {user.email}. Joined {new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}.
      </p>
      <p role="status" className="sticky top-4 z-10 mt-6 rounded-lg bg-green-100 px-4 py-3 text-green-900 empty:hidden dark:bg-green-900 dark:text-green-50">
        {done.message}
      </p>
      <div className="mt-6 space-y-6">
        <Devices version={done.version} onDone={onDone} />
        <Username onDone={onDone} />
        <Password onDone={onDone} />
        <DeleteAccount />
      </div>
    </>
  );
}

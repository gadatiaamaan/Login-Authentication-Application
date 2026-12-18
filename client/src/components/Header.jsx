import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';

const item = 'rounded-lg px-3 py-2 font-medium hover:bg-slate-100 disabled:opacity-60 dark:hover:bg-slate-800';

export default function Header() {
  const { user, request, leave } = useAuth();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function signOut() {
    setBusy(true);
    setProblem('');
    try {
      await request('DELETE', '/session');
      leave();
    } catch (error) {
      setProblem(`You're still signed in. ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold">
          <img src="/icon.svg" alt="" className="size-7" /> Login App
        </Link>
        <nav aria-label="Main" className="-mx-3 flex min-h-10 items-center">
          {user && (
            <>
              <Link to="/profile" className={item}>Profile</Link>
              <button type="button" className={item} disabled={busy} onClick={signOut}>Sign out</button>
            </>
          )}
          {user === null && (
            <>
              <Link to="/signin" className={item}>Sign in</Link>
              <Link to="/signup" className={item}>Sign up</Link>
            </>
          )}
        </nav>
        <p role="alert" className="w-full text-red-700 empty:hidden dark:text-red-400">{problem}</p>
      </div>
    </header>
  );
}

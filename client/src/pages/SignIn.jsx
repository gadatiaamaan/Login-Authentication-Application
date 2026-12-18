import { Link, useLocation } from 'react-router';
import { problems } from '../../../shared/rules.js';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Form, linkClass } from '../components/ui.jsx';

const fields = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'username' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

const check = ({ email, password }) => problems({
  email: !email.trim() && 'Enter your email.',
  password: !password && 'Enter your password.',
});

export default function SignIn() {
  const { setUser } = useAuth();
  const { state } = useLocation();
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold">Sign in</h1>
      {state?.from && <p className="mt-3">Sign in to continue.</p>}
      <Form
        fields={fields}
        check={check}
        submitLabel="Sign in"
        onSubmit={async (values) => setUser((await api('POST', '/session', values)).user)}
      />
      <p className="mt-6">New here? <Link to="/signup" state={state} className={linkClass}>Create an account</Link></p>
    </div>
  );
}

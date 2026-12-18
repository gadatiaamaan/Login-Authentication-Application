import { Link, useLocation } from 'react-router';
import {
  emailProblem, PASSWORD_MIN, passwordProblem, problems, usernameProblem,
} from '../../../shared/rules.js';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Form, linkClass } from '../components/ui.jsx';

const fields = [
  { name: 'username', label: 'Username', autoComplete: 'nickname', autoCapitalize: 'none', spellCheck: false },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'username' },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    hint: `At least ${PASSWORD_MIN} characters. A few random words work well.`,
  },
];

const check = (values) => problems({
  username: usernameProblem(values.username),
  email: emailProblem(values.email),
  password: passwordProblem(values.password, values),
});

export default function SignUp() {
  const { setUser } = useAuth();
  const { state } = useLocation();
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold">Create an account</h1>
      <Form
        fields={fields}
        check={check}
        submitLabel="Create account"
        onSubmit={async (values) => setUser((await api('POST', '/account', values)).user)}
      />
      <p className="mt-6">Already have an account? <Link to="/signin" state={state} className={linkClass}>Sign in</Link></p>
    </div>
  );
}

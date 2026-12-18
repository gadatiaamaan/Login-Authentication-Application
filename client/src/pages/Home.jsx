import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { buttonClass } from '../components/ui.jsx';

export default function Home() {
  const { user } = useAuth();
  return (
    <>
      <h1 className="text-3xl font-bold">{user ? `Welcome, ${user.username}` : 'Your account, under your control'}</h1>
      <p className="mt-4 max-w-prose text-lg text-slate-700 dark:text-slate-300">
        {user
          ? 'You can change your details, see where you are signed in, and sign out of other devices.'
          : 'Create an account, see every device where you are signed in, and sign out of any of them.'}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {user ? (
          <Link to="/profile" className={buttonClass()}>Open your profile</Link>
        ) : (
          <>
            <Link to="/signup" className={buttonClass()}>Create an account</Link>
            <Link to="/signin" className={buttonClass('plain')}>Sign in</Link>
          </>
        )}
      </div>
    </>
  );
}

import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { useAuth } from './auth.jsx';
import Header from './components/Header.jsx';
import { Button, linkClass } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import Profile from './pages/Profile.jsx';
import SignIn from './pages/SignIn.jsx';
import SignUp from './pages/SignUp.jsx';

const titles = { '/': 'Home', '/signin': 'Sign in', '/signup': 'Sign up', '/profile': 'Profile' };

// Remembers the page someone asked for, to return there after they sign in
function SignedIn({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  return user ? children : <Navigate to="/signin" replace state={{ from: pathname }} />;
}

function SignedOut({ children }) {
  const { user } = useAuth();
  const { state } = useLocation();
  return user ? <Navigate to={state?.from ?? '/profile'} replace /> : children;
}

function NotFound() {
  return (
    <>
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-4"><Link to="/" className={linkClass}>Go to the home page</Link></p>
    </>
  );
}

function Pages() {
  const { user, error, refresh } = useAuth();
  if (user === undefined) {
    return error ? (
      <div role="alert">
        <p>{error.message}</p>
        <Button className="mt-4" onClick={refresh}>Try again</Button>
      </div>
    ) : <p role="status">Loading…</p>;
  }
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/signin" element={<SignedOut><SignIn /></SignedOut>} />
      <Route path="/signup" element={<SignedOut><SignUp /></SignedOut>} />
      <Route path="/profile" element={<SignedIn><Profile /></SignedIn>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = `${titles[pathname] ?? 'Page not found'} | Login Authentication App`;
  }, [pathname]);
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Pages />
      </main>
    </>
  );
}

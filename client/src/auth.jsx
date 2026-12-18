import { createContext, startTransition, use, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from './api.js';

const AuthContext = createContext(null);

export const useAuth = () => use(AuthContext);

export function AuthProvider({ children }) {
  // undefined: still checking. null: signed out.
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const refresh = useCallback(() => api('GET', '/session').then(
    (data) => {
      setUser(data.user);
      setError(null);
    },
    setError,
  ), []);

  // Checks again when the person comes back, in case they signed out in another tab
  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);

  // For requests that need a session. If it has ended, the app returns to sign-in.
  const request = useCallback(async (...args) => {
    try {
      return await api(...args);
    } catch (problem) {
      if (problem.status === 401) setUser(null);
      throw problem;
    }
  }, []);

  // Both changes are transitions, so they appear together. Otherwise a private page
  // would see that nobody is signed in and redirect to sign-in first.
  const leave = useCallback(() => startTransition(() => {
    navigate('/');
    setUser(null);
  }), [navigate]);

  const value = useMemo(
    () => ({ user, error, refresh, request, leave, setUser }),
    [user, error, refresh, request, leave],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

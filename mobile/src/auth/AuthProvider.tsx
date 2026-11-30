import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { login as apiLogin } from '../api/auth';
import { getCurrentUser } from '../api/users';
import { ApiError } from '../api/client';
import type { CurrentUser } from '../api/types';
import { clearToken, loadToken, saveToken } from './session';

type AuthValue = {
  token: string | null;
  user: CurrentUser | null;
  loading: boolean;
  sessionError: string;
  login: (loginName: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function invalidSession(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 404);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;

    async function clearInvalidSession() {
      if (active) {
        setToken(null);
        setUser(null);
      }
      try {
        await clearToken();
      } catch (error) {
        if (active) setSessionError(errorMessage(error, 'Could not clear the invalid session.'));
      }
    }

    async function restore() {
      try {
        const saved = await loadToken();
        if (!saved || !active) return;

        try {
          const { user: currentUser } = await getCurrentUser(saved);
          if (!active) return;
          setToken(saved);
          setUser(currentUser);
          setSessionError('');
        } catch (error) {
          if (invalidSession(error)) {
            await clearInvalidSession();
          } else if (active) {
            setSessionError(errorMessage(error, 'Could not restore your session.'));
          }
        }
      } catch (error) {
        if (active) setSessionError(errorMessage(error, 'Could not read your saved session.'));
      }
    }

    restore().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function login(loginName: string, password: string) {
    const result = await apiLogin(loginName, password);
    await saveToken(result.token);
    setToken(result.token);
    setUser(result.user);
    setSessionError('');
  }

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionError('');
    void clearToken().catch((error: unknown) => {
      setSessionError(errorMessage(error, 'Could not clear your saved session.'));
    });
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const { user: currentUser } = await getCurrentUser(token);
      setUser(currentUser);
      setSessionError('');
    } catch (error) {
      if (invalidSession(error)) {
        setToken(null);
        setUser(null);
        try {
          await clearToken();
          setSessionError('');
        } catch (storageProblem) {
          setSessionError(errorMessage(storageProblem, 'Could not clear the invalid session.'));
        }
      } else {
        setSessionError(errorMessage(error, 'Could not refresh your account.'));
      }
    }
  }, [token]);

  return (
    <AuthContext.Provider value={{
      token,
      user,
      loading,
      sessionError,
      login,
      logout,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

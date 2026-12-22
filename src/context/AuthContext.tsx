import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import type { PublicUser } from '../types/library';

export type AuthMode = 'login' | 'register';

interface AuthModalState {
  open: boolean;
  mode: AuthMode;
  reason?: string;
  onSuccess?: () => void;
}

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  authModal: AuthModalState;
  openAuthModal: (options?: {
    mode?: AuthMode;
    reason?: string;
    onSuccess?: () => void;
  }) => void;
  closeAuthModal: () => void;
  setAuthMode: (mode: AuthMode) => void;
  login: (email: string, password: string) => Promise<PublicUser>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    nimNik: string;
    phone?: string;
  }) => Promise<PublicUser>;
  updateProfile: (input: {
    name?: string;
    phone?: string;
    nimNik?: string;
  }) => Promise<PublicUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModal, setAuthModal] = useState<AuthModalState>({
    open: false,
    mode: 'login',
  });

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const res = await api.session();
        if (active) {
          setUser(res.user);
          if (!res.user && getStoredToken()) setStoredToken(null);
        }
      } catch {
        if (active) {
          setUser(null);
          if (getStoredToken()) setStoredToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const openAuthModal = useCallback(
    (options?: { mode?: AuthMode; reason?: string; onSuccess?: () => void }) => {
      setAuthModal({
        open: true,
        mode: options?.mode ?? 'login',
        reason: options?.reason,
        onSuccess: options?.onSuccess,
      });
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false, onSuccess: undefined }));
  }, []);

  const setAuthMode = useCallback((mode: AuthMode) => {
    setAuthModal((prev) => ({ ...prev, mode }));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      nimNik: string;
      phone?: string;
    }) => {
      const res = await api.register(input);
      setStoredToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const updateProfile = useCallback(
    async (input: { name?: string; phone?: string; nimNik?: string }) => {
      const res = await api.updateProfile(input);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // still clear client state
    }
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authModal,
        openAuthModal,
        closeAuthModal,
        setAuthMode,
        login,
        register,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

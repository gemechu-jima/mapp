import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {api,  setAuthToken } from '@/services/api';
import {authStorage} from "@/services/auth.service"
export type UserRole = 'PLAYER' | 'ADMIN';

export type AuthUser = {
  id: string;
  name?: string;
  phone: string;
  role: UserRole;
  hasPassword?: boolean;
};

type AuthContextType = {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: AuthUser, token: string) => void;
  logout: () => void;
  hasRole: (role: UserRole) => boolean;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;

};

const TOKEN_KEY = 'Lucky_token';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Restore session on startup
useEffect(() => {
  let cancelled = false;

  (async () => {
    try {
      const saved = await authStorage.get(TOKEN_KEY);
      if (!saved) return;

      setAuthToken(saved);
      const { data } = await api.get('/users/me');
      const u = data.user ?? data;
      if (cancelled) return;

      setUser({
        id: String(u.id),
        name: u.name ?? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim(),
        phone: u.phone ?? u.phoneNumber,
        role: u.role,
        hasPassword: Boolean(u.hasPassword ?? u.password),
      });
      setToken(saved);
    } catch (e: any) {
      const status = e?.response?.status;
      if (status === 401 || status === 403) {
        // token expired or user blocked
        await authStorage.remove(TOKEN_KEY);
        setAuthToken(null);
      }
      // network error: stay logged out this time, the token is kept for the next start
    } finally {
      if (!cancelled) setIsLoading(false);
    }
  })();

  return () => { cancelled = true; };
}, []);

const login = useCallback((authenticatedUser: AuthUser, accessToken: string) => {
  setUser(authenticatedUser);
  setToken(accessToken);
  setAuthToken(accessToken);
  authStorage.set(TOKEN_KEY, accessToken).catch((e) => {
    console.warn('Failed to persist auth token:', e);
  });
}, []);

const logout = useCallback(() => {
  setUser(null);
  setToken(null);
  setAuthToken(null);
  authStorage.remove(TOKEN_KEY).catch((e) => {
    console.warn('Failed to remove auth token:', e);
  });
}, []);

  const hasRole = useCallback((role: UserRole) => user?.role === role, [user]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: user !== null && token !== null,
      isLoading,
      login,
      logout,
      hasRole,
      showAuthModal, 
      setShowAuthModal
    }),
    [user, token, isLoading, login, logout, hasRole, showAuthModal, setShowAuthModal],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }

  return context;
}

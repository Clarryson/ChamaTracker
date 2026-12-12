import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { authApi, groupsApi, notificationsApi } from '@/api';
import { configureApiClient } from '@/api/client';
import type {
  AuthUser,
  Group,
  LoginRequest,
} from '@/types/api.types';

const ACCESS_TOKEN_KEY = 'chama_access_token';

interface AuthContextValue {
  user: AuthUser | null;
  group: Group | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  unreadNotifications: number;
  login: (payload: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshGroup: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setUnreadNotifications: (count: number) => void;
  setSessionFromAuth: (token: string, user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    sessionStorage.getItem(ACCESS_TOKEN_KEY),
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(sessionStorage.getItem(ACCESS_TOKEN_KEY)),
  );
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const tokenRef = useRef<string | null>(accessToken);
  tokenRef.current = accessToken;

  const clearAuth = useCallback(() => {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    tokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    setGroup(null);
    setUnreadNotifications(0);
  }, []);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      const { accessToken: fresh } = await authApi.refresh();
      sessionStorage.setItem(ACCESS_TOKEN_KEY, fresh);
      tokenRef.current = fresh;
      setAccessToken(fresh);
      return fresh;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    configureApiClient({
      getAccessToken: () => tokenRef.current,
      refreshAccessToken,
      onUnauthorized: clearAuth,
    });
  }, [clearAuth, refreshAccessToken]);

  const refreshGroup = useCallback(async () => {
    try {
      const g = await groupsApi.getMyGroup();
      setGroup(g);
    } catch {
      setGroup(null);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const { unreadCount } = await notificationsApi.getUnreadCount();
      setUnreadNotifications(unreadCount);
    } catch {
      // Ignore if notifications module isn't ready yet
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await authApi.me();
    setUser(me);
    if (me.groupId) {
      await refreshGroup();
    } else {
      setGroup(null);
    }
    await refreshUnreadCount();
  }, [refreshGroup, refreshUnreadCount]);

  useEffect(() => {
    if (!accessToken) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const me = await authApi.me();
        if (cancelled) return;
        setUser(me);
        if (me.groupId) {
          try {
            const g = await groupsApi.getMyGroup();
            if (!cancelled) setGroup(g);
          } catch {
            if (!cancelled) setGroup(null);
          }
        }
        try {
          const { unreadCount } = await notificationsApi.getUnreadCount();
          if (!cancelled) setUnreadNotifications(unreadCount);
        } catch {
          // Optional endpoint
        }
      } catch {
        if (!cancelled) clearAuth();
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [accessToken, clearAuth]);

  const setSessionFromAuth = useCallback((token: string, nextUser: AuthUser) => {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
    tokenRef.current = token;
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (payload: LoginRequest) => {
      const result = await authApi.login(payload);
      setSessionFromAuth(result.accessToken, result.user);
      if (result.user.groupId) {
        try {
          const g = await groupsApi.getMyGroup();
          setGroup(g);
        } catch {
          setGroup(null);
        }
      }
      try {
        const { unreadCount } = await notificationsApi.getUnreadCount();
        setUnreadNotifications(unreadCount);
      } catch {
        // ignore
      }
    },
    [setSessionFromAuth],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session regardless
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      group,
      accessToken,
      isAuthenticated: Boolean(user),
      isLoading,
      unreadNotifications,
      login,
      logout,
      refreshUser,
      refreshGroup,
      refreshUnreadCount,
      setUnreadNotifications,
      setSessionFromAuth,
    }),
    [
      accessToken,
      group,
      isLoading,
      login,
      logout,
      refreshGroup,
      refreshUnreadCount,
      refreshUser,
      setSessionFromAuth,
      unreadNotifications,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

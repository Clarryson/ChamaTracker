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
import {
  DEMO_GROUP,
  DEMO_USERS_BY_ROLE,
} from '@/data/demoData';
import type {
  AuthUser,
  Group,
  GroupRole,
  LoginRequest,
} from '@/types/api.types';

const ACCESS_TOKEN_KEY = 'chama_access_token';
const DEMO_MODE_KEY = 'chama_demo_mode';
const DEMO_ROLE_KEY = 'chama_demo_role';

interface AuthContextValue {
  user: AuthUser | null;
  group: Group | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isDemoMode: boolean;
  unreadNotifications: number;
  login: (payload: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshGroup: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setUnreadNotifications: (count: number) => void;
  enterDemoMode: (role?: GroupRole) => void;
  switchDemoRole: (role: GroupRole) => void;
  exitDemoMode: () => void;
  setSessionFromAuth: (token: string, user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    sessionStorage.getItem(ACCESS_TOKEN_KEY),
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(
    () => localStorage.getItem(DEMO_MODE_KEY) === 'true',
  );
  const [demoRole, setDemoRole] = useState<GroupRole>(() => {
    const saved = localStorage.getItem(DEMO_ROLE_KEY) as GroupRole | null;
    return saved && saved in DEMO_USERS_BY_ROLE ? saved : 'CHAIRPERSON';
  });
  const [user, setUser] = useState<AuthUser | null>(() =>
    localStorage.getItem(DEMO_MODE_KEY) === 'true'
      ? DEMO_USERS_BY_ROLE[
          ((localStorage.getItem(DEMO_ROLE_KEY) as GroupRole | null) ??
            'CHAIRPERSON')
        ]
      : null,
  );
  const [group, setGroup] = useState<Group | null>(() =>
    localStorage.getItem(DEMO_MODE_KEY) === 'true' ? DEMO_GROUP : null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (localStorage.getItem(DEMO_MODE_KEY) === 'true') return false;
    return Boolean(sessionStorage.getItem(ACCESS_TOKEN_KEY));
  });
  const [unreadNotifications, setUnreadNotifications] = useState<number>(() =>
    localStorage.getItem(DEMO_MODE_KEY) === 'true' ? 2 : 0,
  );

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
      onUnauthorized: () => {
        if (localStorage.getItem(DEMO_MODE_KEY) !== 'true') {
          clearAuth();
        }
      },
    });
  }, [clearAuth, refreshAccessToken]);

  const refreshGroup = useCallback(async () => {
    if (isDemoMode) {
      setGroup(DEMO_GROUP);
      return;
    }
    try {
      const g = await groupsApi.getMyGroup();
      setGroup(g);
    } catch {
      setGroup(null);
    }
  }, [isDemoMode]);

  const refreshUnreadCount = useCallback(async () => {
    if (isDemoMode) return;
    try {
      const { unreadCount } = await notificationsApi.getUnreadCount();
      setUnreadNotifications(unreadCount);
    } catch {
      // Ignore if notifications module isn't ready yet
    }
  }, [isDemoMode]);

  const refreshUser = useCallback(async () => {
    if (isDemoMode) {
      setUser(DEMO_USERS_BY_ROLE[demoRole]);
      setGroup(DEMO_GROUP);
      return;
    }
    const me = await authApi.me();
    setUser(me);
    if (me.groupId) {
      await refreshGroup();
    } else {
      setGroup(null);
    }
    await refreshUnreadCount();
  }, [demoRole, isDemoMode, refreshGroup, refreshUnreadCount]);

  useEffect(() => {
    if (isDemoMode) {
      setIsLoading(false);
      return;
    }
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
  }, [accessToken, clearAuth, isDemoMode]);

  const setSessionFromAuth = useCallback((token: string, nextUser: AuthUser) => {
    localStorage.removeItem(DEMO_MODE_KEY);
    setIsDemoMode(false);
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
    if (isDemoMode) {
      localStorage.removeItem(DEMO_MODE_KEY);
      localStorage.removeItem(DEMO_ROLE_KEY);
      setIsDemoMode(false);
      clearAuth();
      return;
    }
    try {
      await authApi.logout();
    } catch {
      // Clear local session regardless
    } finally {
      clearAuth();
    }
  }, [clearAuth, isDemoMode]);

  const enterDemoMode = useCallback((role: GroupRole = 'CHAIRPERSON') => {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    tokenRef.current = null;
    setAccessToken(null);
    localStorage.setItem(DEMO_MODE_KEY, 'true');
    localStorage.setItem(DEMO_ROLE_KEY, role);
    setIsDemoMode(true);
    setDemoRole(role);
    setUser(DEMO_USERS_BY_ROLE[role]);
    setGroup(DEMO_GROUP);
    setUnreadNotifications(2);
    setIsLoading(false);
  }, []);

  const switchDemoRole = useCallback((role: GroupRole) => {
    localStorage.setItem(DEMO_ROLE_KEY, role);
    setDemoRole(role);
    setUser(DEMO_USERS_BY_ROLE[role]);
  }, []);

  const exitDemoMode = useCallback(() => {
    localStorage.removeItem(DEMO_MODE_KEY);
    localStorage.removeItem(DEMO_ROLE_KEY);
    setIsDemoMode(false);
    clearAuth();
  }, [clearAuth]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      group,
      accessToken,
      isAuthenticated: Boolean(user),
      isLoading,
      isDemoMode,
      unreadNotifications,
      login,
      logout,
      refreshUser,
      refreshGroup,
      refreshUnreadCount,
      setUnreadNotifications,
      enterDemoMode,
      switchDemoRole,
      exitDemoMode,
      setSessionFromAuth,
    }),
    [
      accessToken,
      enterDemoMode,
      exitDemoMode,
      group,
      isDemoMode,
      isLoading,
      login,
      logout,
      refreshGroup,
      refreshUnreadCount,
      refreshUser,
      setSessionFromAuth,
      switchDemoRole,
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

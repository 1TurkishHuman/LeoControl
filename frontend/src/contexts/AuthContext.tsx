import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError, setUnauthorizedHandler } from "../services/api";
import { authApi } from "../services/authApi";
import type { SessionUser } from "../services/types";

interface AuthContextValue {
  user: SessionUser | null;
  /** İlk yükleme sürüyor mu */
  loading: boolean;
  /** Sistemde hiç yönetici yok → kurulum sihirbazı */
  needsSetup: boolean;
  isAdmin: boolean;
  isGuest: boolean;
  refresh: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  guestLogin: () => Promise<void>;
  setup: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  finishSetup: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const status = await authApi.setupStatus();
      setNeedsSetup(status.needs_setup);

      if (status.needs_setup) {
        setUser(null);
        return;
      }

      try {
        const session = await authApi.me();
        setUser(session.user);
      } catch (error) {
        // 401 beklenen durum: henüz giriş yapılmamış.
        if (!(error instanceof ApiError) || error.status !== 401) {
          // Ağ hatası vb. → sessizce giriş ekranında kal
        }
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Herhangi bir istek 401 dönerse oturumu kapat
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  // Tema: misafir girişinde yeşil
  useEffect(() => {
    document.documentElement.dataset.theme = user?.role === "guest" ? "guest" : "admin";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", user?.role === "guest" ? "#2F7D4F" : "#BF3C26");
    }
  }, [user]);

  const login = useCallback(async (username: string, password: string) => {
    const session = await authApi.login(username, password);
    setUser(session.user);
    setNeedsSetup(false);
  }, []);

  const guestLogin = useCallback(async () => {
    const session = await authApi.guestLogin();
    setUser(session.user);
    setNeedsSetup(false);
  }, []);

  const setup = useCallback(async (username: string, password: string) => {
    const session = await authApi.setup(username, password);
    setUser(session.user);
    setNeedsSetup(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      await loadSession();
    }
  }, [loadSession]);

  const finishSetup = useCallback(() => setNeedsSetup(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      needsSetup,
      isAdmin: user?.role === "admin",
      isGuest: user?.role === "guest",
      refresh: loadSession,
      login,
      guestLogin,
      setup,
      logout,
      finishSetup,
    }),
    [user, loading, needsSetup, loadSession, login, guestLogin, setup, logout, finishSetup],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth, AuthProvider içinde kullanılmalıdır.");
  }
  return context;
}

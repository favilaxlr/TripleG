import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Platform } from "react-native";
import { api } from "./api";
import type { User } from "./types";

const TOKEN_KEY = "triple_g_mobile_token";
const USER_KEY = "triple_g_mobile_user";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  // On web SPA, avoid a long blocked boot if storage/API is slow.
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const storedToken = await Promise.race([
        AsyncStorage.getItem(TOKEN_KEY),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ]);

      if (!storedToken) {
        setUser(null);
        setToken(null);
        return;
      }

      try {
        const { user: me } = await api.me(storedToken);
        setToken(storedToken);
        setUser(me);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(me));
      } catch {
        await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
        setUser(null);
        setToken(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const safetyMs = Platform.OS === "web" ? 3000 : 12000;
    const safety = setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, safetyMs);

    refresh().finally(() => {
      if (!cancelled) clearTimeout(safety);
    });

    return () => {
      cancelled = true;
      clearTimeout(safety);
    };
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const { token: nextToken, user: nextUser } = await api.login(
      email,
      password
    );
    await AsyncStorage.setItem(TOKEN_KEY, nextToken);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setLoading(false);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, logout, refresh }),
    [user, token, loading, login, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

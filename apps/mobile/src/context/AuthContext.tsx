import { signOutOfGoogle } from "@/helpers/googleSignIn";
import { apiClient, configureTokenRefresh } from "@nearcommerce/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import React, { createContext, useContext, useEffect, useState } from "react";

// SecureStore keys only allow alphanumeric characters, ".", "-" and "_" (no "@").
const SECURE_TOKEN_KEY = "nearcommerce_token";
const SECURE_REFRESH_TOKEN_KEY = "nearcommerce_refresh_token";

// Legacy AsyncStorage keys used before tokens moved to encrypted storage.
const LEGACY_TOKEN_KEY = "@nearcommerce_token";
const LEGACY_REFRESH_TOKEN_KEY = "@nearcommerce_refresh_token";

// Reads a token from SecureStore, transparently migrating any legacy plaintext copy from
// AsyncStorage so signed-in users stay logged in after updating the app.
async function readToken(
  secureKey: string,
  legacyKey: string,
): Promise<string | null> {
  const stored = await SecureStore.getItemAsync(secureKey);
  if (stored) return stored;

  const legacy = await AsyncStorage.getItem(legacyKey);
  if (!legacy) return null;

  await SecureStore.setItemAsync(secureKey, legacy);
  await AsyncStorage.removeItem(legacyKey);
  return legacy;
}

interface AuthContextType {
  // The stored JWT access token, or null if not authenticated.
  token: string | null;
  // True while the initial token is being read from secure storage.
  isLoading: boolean;
  // Persist a new token and attach it to the shared Axios instance.
  login: (token: string, refreshToken?: string) => Promise<void>;
  // Sign out: revoke the refresh token on the server (best effort), then clear local state.
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore persisted token on first mount (and migrate any legacy AsyncStorage tokens).
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      readToken(SECURE_TOKEN_KEY, LEGACY_TOKEN_KEY),
      readToken(SECURE_REFRESH_TOKEN_KEY, LEGACY_REFRESH_TOKEN_KEY),
    ])
      .then(([stored]) => {
        if (isMounted && stored) {
          setToken(stored);
          apiClient.defaults.headers.common["Authorization"] =
            `Bearer ${stored}`;
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const applyAccessToken = (value: string) => {
    apiClient.defaults.headers.common["Authorization"] = `Bearer ${value}`;
    setToken(value);
  };

  const clearLocal = async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(SECURE_TOKEN_KEY),
      SecureStore.deleteItemAsync(SECURE_REFRESH_TOKEN_KEY),
      AsyncStorage.removeItem(LEGACY_TOKEN_KEY),
      AsyncStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY),
    ]);
    delete apiClient.defaults.headers.common["Authorization"];
    setToken(null);
  };

  // Silent refresh: a 401 swaps the refresh token for a new pair. If that fails the
  // user is signed out, and the app shell sends them to the login screen.
  useEffect(() => {
    configureTokenRefresh({
      getRefreshToken: () =>
        readToken(SECURE_REFRESH_TOKEN_KEY, LEGACY_REFRESH_TOKEN_KEY),
      onTokens: async ({ accessToken, refreshToken }) => {
        await Promise.all([
          SecureStore.setItemAsync(SECURE_TOKEN_KEY, accessToken),
          SecureStore.setItemAsync(SECURE_REFRESH_TOKEN_KEY, refreshToken),
        ]);
        applyAccessToken(accessToken);
      },
      onAuthFailure: clearLocal,
    });
    return () => configureTokenRefresh(null);
    // The handlers only use stable setters and module-level objects.
  }, []);

  const login = async (newToken: string, refreshToken?: string) => {
    await SecureStore.setItemAsync(SECURE_TOKEN_KEY, newToken);
    if (refreshToken)
      await SecureStore.setItemAsync(SECURE_REFRESH_TOKEN_KEY, refreshToken);
    applyAccessToken(newToken);
  };

  const logout = async () => {
    const refreshToken = await readToken(
      SECURE_REFRESH_TOKEN_KEY,
      LEGACY_REFRESH_TOKEN_KEY,
    );
    await clearLocal();
    await signOutOfGoogle();
    if (refreshToken)
      await apiClient
        .post("/auth/logout", { refresh_token: refreshToken })
        .catch(() => undefined);
  };

  return (
    <AuthContext.Provider value={{ token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Convenience hook — throws if used outside <AuthProvider>.
export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an <AuthProvider>");
  return ctx;
}

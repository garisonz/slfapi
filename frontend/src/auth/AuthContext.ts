import { createContext, useContext } from "react";
import type { User } from "../api/auth";
import type { request } from "../api/request";

type AuthContextValue = {
  user: User | null;
  expiresAt?: number;
  api: typeof request;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

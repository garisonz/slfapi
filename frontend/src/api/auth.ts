import { request } from "./request";

export type User = { id: string; email: string; created_at: string };
export type Credentials = { email: string; password: string };
export type Token = {
  access_token: string;
  token_type: "bearer";
  expires_at: string;
};

function credentialsRequest(credentials: Credentials): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  };
}

export const authApi = {
  signup: (credentials: Credentials) => request<User>("/auth/signup", credentialsRequest(credentials)),
  login: (credentials: Credentials) => request<Token>("/auth/login", credentialsRequest(credentials)),
  me: (token: string) => request<User>("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  }),
  logout: (token: string) => request<void>("/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  }),
};

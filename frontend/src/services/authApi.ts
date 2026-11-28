/** Kimlik doğrulama API çağrıları. */

import { api } from "./api";
import type {
  ApprovalStatus,
  LoginAccountsResponse,
  SessionResponse,
  SetupStatus,
} from "./types";

export const authApi = {
  setupStatus: () => api.get<SetupStatus>("/auth/setup-status"),

  accounts: () => api.get<LoginAccountsResponse>("/auth/accounts"),

  me: () => api.get<SessionResponse>("/auth/me"),

  setup: (username: string, password: string) =>
    api.post<SessionResponse>("/auth/setup", { username, password }),

  login: (username: string, password: string) =>
    api.post<SessionResponse>("/auth/login", { username, password }, true),

  guestLogin: () => api.post<SessionResponse>("/auth/guest-login"),

  logout: () => api.post<void>("/auth/logout"),

  verifyAdmin: (username: string, password: string) =>
    api.post<ApprovalStatus>("/auth/admin-mode/verify", { username, password }, true),

  approvalStatus: () => api.get<ApprovalStatus>("/auth/admin-mode/status"),

  exitAdminMode: () => api.post<void>("/auth/admin-mode/exit"),
};

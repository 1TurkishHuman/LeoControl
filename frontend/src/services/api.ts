/**
 * Merkezi HTTP istemcisi.
 *
 * - Oturum HttpOnly cookie ile taşınır → her istekte `credentials: "include"`.
 * - Backend hataları {"detail","code"} biçiminde döner; burada ApiError'a çevrilir.
 * - 401 gelirse oturum düşmüş demektir; AuthContext bunu dinleyip girişe yönlendirir.
 */

const BASE = "/api/v1";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** Oturum düştüğünde çağrılacak geri bildirim (AuthContext kayıt eder). */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** 401 alındığında oturumu kapatma (login denemeleri için). */
  skipAuthRedirect?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, skipAuthRedirect = false } = options;

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      credentials: "include",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Sunucuya ulaşılamadı. Ağ bağlantısını ve sunucunun açık olduğunu kontrol edin.",
      0,
      "NETWORK_ERROR",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = text ? safeJsonParse(text) : null;

  if (!response.ok) {
    const record =
      data !== null && typeof data === "object" ? (data as Record<string, unknown>) : null;

    const detail =
      record && typeof record.detail === "string"
        ? record.detail
        : `İstek başarısız (HTTP ${response.status}).`;
    const code =
      record && typeof record.code === "string" ? record.code : `HTTP_${response.status}`;

    if (response.status === 401 && !skipAuthRedirect) {
      onUnauthorized?.();
    }
    throw new ApiError(detail, response.status, code);
  }

  return data as T;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown, skipAuthRedirect = false) =>
    request<T>(path, { method: "POST", body, skipAuthRedirect }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

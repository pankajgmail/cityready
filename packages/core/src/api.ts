import type {
  AdminStats, AdminUserDetail, AdminUserFilter, AdminUserList, AskRequest, AskResponse, DraftRequest, DraftResponse,
  Jurisdiction, JurisdictionRequest, PublicAppConfig, ReviewRequest, ReviewResponse, UserProfile,
} from "./types";

/**
 * Error from the API. Useful codes: "auth_required" / "auth_invalid" (401: sign in again),
 * "blocked" (423: account suspended), "moderation" (422: see data.field / data.strikes),
 * "ai_withheld" (422: the AI reply failed the content filter; no strike),
 * "quota" (429), "timeout" / "network" (status 0).
 */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public data?: Record<string, unknown>) { super(message); }
}

/**
 * Client for the CityReady API. baseUrl is the site origin (e.g. https://cityready.life);
 * all routes live under /api/v1.
 */
export function createApi(baseUrl: string, opts: {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  clientId?: string;
  /** Returns a current Cognito ID token (refreshing if needed), or null when signed out. */
  getToken?: () => Promise<string | null>;
} = {}) {
  const root = baseUrl.replace(/\/+$/, "") + "/api/v1";
  const f = opts.fetchImpl || fetch;

  async function call<T>(path: string, init?: { method?: string; body?: unknown; timeoutMs?: number; auth?: boolean }): Promise<T> {
    let token: string | null = null;
    if (init?.auth) {
      token = opts.getToken ? await opts.getToken() : null;
      if (!token) throw new ApiError("Please sign in to use this feature.", 401, "auth_required");
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? opts.timeoutMs ?? 20000);
    try {
      const res = await f(root + path, {
        method: init?.method || "GET",
        headers: {
          ...(init?.body ? { "content-type": "application/json" } : {}),
          ...(opts.clientId ? { "x-cityready-client": opts.clientId } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: init?.body ? JSON.stringify(init.body) : undefined,
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError((data && data.message) || "Something went wrong. Please try again.", res.status, data && data.code, data || undefined);
      return (res.status === 204 ? undefined : data) as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if ((e as Error).name === "AbortError") throw new ApiError("The request timed out. Please try again.", 0, "timeout");
      throw new ApiError("Can't reach CityReady. Check your connection and try again.", 0, "network");
    } finally {
      clearTimeout(timer);
    }
  }

  const u = (sub: string) => `/admin/users/${encodeURIComponent(sub)}`;
  return {
    config: () => call<PublicAppConfig>("/config"),
    jurisdiction: (id: string) => call<Jurisdiction>(`/jurisdictions/${encodeURIComponent(id)}`),
    // Signed-in endpoints
    ask: (r: AskRequest) => call<AskResponse>("/ai/ask", { method: "POST", body: r, timeoutMs: 60000, auth: true }),
    review: (r: ReviewRequest) => call<ReviewResponse>("/ai/review", { method: "POST", body: r, timeoutMs: 90000, auth: true }),
    draft: (r: DraftRequest) => call<DraftResponse>("/ai/draft", { method: "POST", body: r, timeoutMs: 90000, auth: true }),
    requestJurisdiction: (r: JurisdictionRequest) => call<{ ok: true }>("/requests", { method: "POST", body: r, auth: true }),
    /** Registers the user on first call; returns the profile (status, strikes, isAdmin). */
    me: () => call<{ user: UserProfile }>("/me", { auth: true }),
    /** Permanently deletes the account and its data (App Store / Play requirement). */
    deleteMe: () => call<void>("/me", { method: "DELETE", auth: true }),
    admin: {
      stats: () => call<AdminStats>("/admin/stats", { auth: true }),
      users: (q: { filter?: AdminUserFilter; search?: string; cursor?: string } = {}) => {
        const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
        return call<AdminUserList>(`/admin/users${qs ? `?${qs}` : ""}`, { auth: true });
      },
      user: (sub: string) => call<AdminUserDetail>(u(sub), { auth: true }),
      block: (sub: string, reason: string) => call<{ user: UserProfile }>(`${u(sub)}/block`, { method: "POST", body: { reason }, auth: true }),
      unblock: (sub: string) => call<{ user: UserProfile }>(`${u(sub)}/unblock`, { method: "POST", body: {}, auth: true }),
      clearStrikes: (sub: string) => call<{ user: UserProfile }>(`${u(sub)}/clear-strikes`, { method: "POST", body: {}, auth: true }),
      setAdmin: (sub: string, admin: boolean) => call<{ user: UserProfile }>(`${u(sub)}/admin`, { method: "POST", body: { admin }, auth: true }),
    },
  };
}
export type CityReadyApi = ReturnType<typeof createApi>;

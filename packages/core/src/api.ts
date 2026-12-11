import type {
  AskRequest, AskResponse, DraftRequest, DraftResponse, Jurisdiction, JurisdictionRequest,
  PublicAppConfig, ReviewRequest, ReviewResponse,
} from "./types";

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

/**
 * Client for the CityReady API. baseUrl is the site origin (e.g. https://cityready.life);
 * all routes live under /api/v1.
 */
export function createApi(baseUrl: string, opts: { timeoutMs?: number; fetchImpl?: typeof fetch; clientId?: string } = {}) {
  const root = baseUrl.replace(/\/+$/, "") + "/api/v1";
  const f = opts.fetchImpl || fetch;

  async function call<T>(path: string, init?: { method?: string; body?: unknown; timeoutMs?: number }): Promise<T> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? opts.timeoutMs ?? 20000);
    try {
      const res = await f(root + path, {
        method: init?.method || "GET",
        headers: {
          ...(init?.body ? { "content-type": "application/json" } : {}),
          ...(opts.clientId ? { "x-cityready-client": opts.clientId } : {}),
        },
        body: init?.body ? JSON.stringify(init.body) : undefined,
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError((data && data.message) || "Something went wrong. Please try again.", res.status, data && data.code);
      return data as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if ((e as Error).name === "AbortError") throw new ApiError("The request timed out. Please try again.", 0, "timeout");
      throw new ApiError("Can't reach CityReady. Check your connection and try again.", 0, "network");
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    config: () => call<PublicAppConfig>("/config"),
    jurisdiction: (id: string) => call<Jurisdiction>(`/jurisdictions/${encodeURIComponent(id)}`),
    ask: (r: AskRequest) => call<AskResponse>("/ai/ask", { method: "POST", body: r, timeoutMs: 60000 }),
    review: (r: ReviewRequest) => call<ReviewResponse>("/ai/review", { method: "POST", body: r, timeoutMs: 90000 }),
    draft: (r: DraftRequest) => call<DraftResponse>("/ai/draft", { method: "POST", body: r, timeoutMs: 90000 }),
    requestJurisdiction: (r: JurisdictionRequest) => call<{ ok: true }>("/requests", { method: "POST", body: r }),
  };
}
export type CityReadyApi = ReturnType<typeof createApi>;

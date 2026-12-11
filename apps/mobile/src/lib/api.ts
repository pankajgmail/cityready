import { createApi } from "@cityready/core";
import { ApiError } from "@cityready/core";

export const API_BASE = process.env.EXPO_PUBLIC_API_BASE || "https://cityready.life";

let tokenGetter: () => Promise<string | null> = async () => null;
/** Set by AuthProvider: returns a fresh ID token or null. */
export const setTokenGetter = (fn: () => Promise<string | null>) => { tokenGetter = fn; };
export const api = createApi(API_BASE, { clientId: "cityready-app", getToken: () => tokenGetter() });

export interface ApiEvent { type: "signed_out" | "blocked"; reason?: string }
let listener: ((e: ApiEvent) => void) | null = null;
export const onApiEvent = (fn: ((e: ApiEvent) => void) | null) => { listener = fn; };

export interface ModerationHit { field?: string; strikes: number; flagged: boolean; message: string }
/** Returns details when the error is a server moderation (422) rejection. */
export function moderationHit(e: unknown): ModerationHit | null {
  if (e instanceof ApiError && e.code === "moderation") {
    const d = (e.data || {}) as { field?: string; strikes?: number; flagged?: boolean };
    return { field: d.field, strikes: Number(d.strikes) || 0, flagged: !!d.flagged, message: e.message };
  }
  return null;
}

/** Friendly text for AI / network failures. */
export function aiErrorMessage(e: unknown): { text: string; offline: boolean } {
  if (e instanceof ApiError) {
    // Account-level problems are handled globally (sign out / suspended screen).
    if (e.status === 401 || e.code === "auth_required" || e.code === "auth_invalid") {
      listener?.({ type: "signed_out" });
      return { text: "Please sign in again to use CityReady AI.", offline: false };
    }
    if (e.code === "blocked") {
      listener?.({ type: "blocked", reason: (e.data as { reason?: string } | undefined)?.reason });
      return { text: "Your account is suspended.", offline: false };
    }
    // Reply withheld by the content filter: no strike, show the server message.
    if (e.code === "ai_withheld") return { text: e.message, offline: false };
    if (e.code === "quota") {
      return { text: "CityReady AI has reached its free daily limit. Please try again tomorrow. Everything else in the app still works.", offline: false };
    }
    if (e.code === "network" || e.code === "timeout" || e.status === 0 || e.status === 404 || e.status >= 502) {
      return { text: "CityReady AI is unavailable right now. It needs an internet connection (or may not be switched on yet). The audit, health check, checklist and resources all work offline.", offline: true };
    }
    return { text: e.message, offline: false };
  }
  return { text: "Something went wrong. Please try again.", offline: false };
}

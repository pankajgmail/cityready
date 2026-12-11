import { createApi } from "@cityready/core";
import { ApiError } from "@cityready/core";

export const API_BASE = process.env.EXPO_PUBLIC_API_BASE || "https://cityready.life";
export const api = createApi(API_BASE, { clientId: "cityready-app" });

/** Friendly text for AI / network failures. */
export function aiErrorMessage(e: unknown): { text: string; offline: boolean } {
  if (e instanceof ApiError) {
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

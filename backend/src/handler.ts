import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { AppConfig, PublicAppConfig } from "@cityready/core";
import { HttpError, clientIp, json, parseBody, required, str } from "./http";
import { consumeQuota, getAppConfig, getJurisdiction, saveJurisdictionRequest } from "./store";
import { ask, bedrockGenerator, draft, review } from "./ai";

const PUBLIC_CACHE = { "cache-control": "public, max-age=300, stale-while-revalidate=3600" };

export function publicConfig(c: AppConfig): PublicAppConfig {
  return { ...c, ai: { enabled: c.ai.enabled, limits: c.ai.limits } };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const method = event.requestContext.http.method;
  const path = (event.rawPath || "/").replace(/\/+$/, "") || "/";
  const started = Date.now();
  let status = 500;
  try {
    const res = await route(method, path, event);
    status = res.statusCode ?? 200;
    return res;
  } catch (e) {
    if (e instanceof HttpError) {
      status = e.status;
      return json(e.status, { message: e.message, code: e.code });
    }
    console.error(JSON.stringify({ msg: "unhandled", error: (e as Error).message, stack: (e as Error).stack }));
    return json(500, { message: "Something went wrong. Please try again.", code: "internal" });
  } finally {
    // No request bodies or IPs are logged.
    console.log(JSON.stringify({ msg: "request", method, path, status, ms: Date.now() - started }));
  }
}

async function route(method: string, path: string, event: APIGatewayProxyEventV2) {
  if (method === "GET" && path === "/api/v1/health") return json(200, { ok: true });

  if (method === "GET" && path === "/api/v1/config") {
    return json(200, publicConfig(await getAppConfig()), PUBLIC_CACHE);
  }

  const jm = path.match(/^\/api\/v1\/jurisdictions\/([^/]+)$/);
  if (method === "GET" && jm) {
    return json(200, await getJurisdiction(decodeURIComponent(jm[1])), PUBLIC_CACHE);
  }

  const am = path.match(/^\/api\/v1\/ai\/(ask|review|draft)$/);
  if (method === "POST" && am) {
    const body = parseBody(event);
    const cfg = await getAppConfig();
    if (!cfg.ai.enabled) throw new HttpError(503, "CityReady AI is turned off right now. The calculators and checklist still work.", "ai_disabled");
    const j = await getJurisdiction(required(body.jurisdiction, "Please choose your city or county first."));
    await consumeQuota(clientIp(event, process.env.ORIGIN_SECRET), cfg.ai.quota);
    const gen = bedrockGenerator(cfg);
    const fn = { ask, review, draft }[am[1] as "ask" | "review" | "draft"];
    return json(200, await fn(cfg, j, body, gen));
  }

  if (method === "POST" && path === "/api/v1/requests") {
    const cfg = await getAppConfig();
    if (!cfg.features.jurisdictionRequests) throw new HttpError(404, "Not found.", "not_found");
    const body = parseBody(event);
    const place = required(body.place, "Please tell us your city or county.").slice(0, 120);
    const country = str(body.country).toUpperCase();
    if (country !== "US" && country !== "CA") throw new HttpError(400, "Please choose the United States or Canada.");
    const email = str(body.email).trim().slice(0, 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "That email address doesn't look right.");
    const note = str(body.note).trim().slice(0, 1000);
    await saveJurisdictionRequest(clientIp(event, process.env.ORIGIN_SECRET), { place, country, ...(email ? { email } : {}), ...(note ? { note } : {}) });
    return json(201, { ok: true });
  }

  throw new HttpError(404, "Not found.", "not_found");
}

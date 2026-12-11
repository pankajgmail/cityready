import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";

export class HttpError extends Error {
  /** extra: additional JSON fields returned with the error (e.g. field, strikes). */
  constructor(public status: number, message: string, public code = "bad_request", public extra?: Record<string, unknown>) { super(message); }
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode: status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
    body: JSON.stringify(body),
  };
}

export function parseBody(event: APIGatewayProxyEventV2): Record<string, unknown> {
  if (!event.body) throw new HttpError(400, "Missing request body.");
  if (event.body.length > 200_000) throw new HttpError(413, "Request is too large.", "too_large");
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
}

export const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

export function required(v: unknown, message: string): string {
  const s = str(v).trim();
  if (!s) throw new HttpError(400, message);
  return s;
}

/**
 * Client IP for quotas. CloudFront adds CloudFront-Viewer-Address and a secret origin header;
 * the viewer address is only trusted when the secret matches (otherwise anyone could spoof it).
 */
export function clientIp(event: APIGatewayProxyEventV2, originSecret: string | undefined): string {
  const h = event.headers || {};
  if (originSecret && h["x-origin-verify"] === originSecret && h["cloudfront-viewer-address"]) {
    const a = h["cloudfront-viewer-address"];
    return a.slice(0, a.lastIndexOf(":")) || a; // "ip:port" (IPv6 contains colons too)
  }
  return event.requestContext?.http?.sourceIp || "unknown";
}

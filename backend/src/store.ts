import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { createHash, randomUUID } from "node:crypto";
import type { AppConfig, Jurisdiction } from "@cityready/core";
import { HttpError } from "./http";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});
const TABLE = process.env.TABLE_NAME!;
const BUCKET = process.env.DATA_BUCKET!;
const TTL_MS = 60_000;

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function getDoc<T>(sk: string): Promise<T | null> {
  const r = await ddb.send(new GetCommand({ TableName: TABLE, Key: { pk: "CONFIG", sk } }));
  return r.Item?.doc ? (JSON.parse(r.Item.doc as string) as T) : null;
}

export async function getAppConfig(): Promise<AppConfig> {
  return cached("app", async () => {
    const c = await getDoc<AppConfig>("app");
    if (!c) throw new HttpError(503, "CityReady is being set up. Please try again soon.", "not_configured");
    return c;
  });
}

export async function getJurisdiction(id: string): Promise<Jurisdiction> {
  if (!/^[a-z0-9-]{2,64}$/.test(id)) throw new HttpError(404, "Unknown jurisdiction.", "not_found");
  const j = await cached(`j:${id}`, () => getDoc<Jurisdiction>(`jurisdiction#${id}`));
  if (!j || j.status === "planned") throw new HttpError(404, "Unknown jurisdiction.", "not_found");
  return j;
}

export interface KnowledgeBase {
  docs: { title: string; url: string }[];
  chunks: { d: number; p: number; t: string }[];
  idx: Record<string, string>;
  len: number[];
  avgdl: number;
}

export async function getKnowledgeBase(key: string): Promise<KnowledgeBase> {
  return cached(`kb:${key}`, async () => {
    const r = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    return JSON.parse(await r.Body!.transformToString("utf8")) as KnowledgeBase;
  });
}

const day = () => new Date().toISOString().slice(0, 10);
const ttl = (days: number) => Math.floor(Date.now() / 1000) + days * 86400;
export const hashIp = (ip: string) => createHash("sha256").update((process.env.IP_SALT || "") + ip).digest("hex").slice(0, 32);

async function bump(pk: string): Promise<number> {
  const r = await ddb.send(new UpdateCommand({
    TableName: TABLE,
    Key: { pk, sk: day() },
    UpdateExpression: "ADD #n :one SET #ttl = if_not_exists(#ttl, :ttl)",
    ExpressionAttributeNames: { "#n": "n", "#ttl": "ttl" },
    ExpressionAttributeValues: { ":one": 1, ":ttl": ttl(2) },
    ReturnValues: "UPDATED_NEW",
  }));
  return Number(r.Attributes?.n ?? 0);
}

/** Counts one AI call against the per-IP and global daily quotas. */
export async function consumeQuota(ip: string, quota: AppConfig["ai"]["quota"]): Promise<void> {
  const mine = await bump(`USAGE#${hashIp(ip)}`);
  if (mine > quota.perIpPerDay) {
    throw new HttpError(429, "You've reached today's free CityReady AI limit. The calculators and checklist still work, and AI will be back tomorrow.", "quota");
  }
  const all = await bump("USAGE#ALL");
  if (all > quota.globalPerDay) {
    throw new HttpError(429, "CityReady AI is very busy today. Please try again tomorrow. The calculators and checklist still work.", "quota");
  }
}

/** Rate-limits county requests to a handful per IP per day. */
export async function saveJurisdictionRequest(ip: string, r: { place: string; country: string; email?: string; note?: string }) {
  const n = await bump(`REQLIMIT#${hashIp(ip)}`);
  if (n > 5) throw new HttpError(429, "Thanks! We've already received your requests today.", "quota");
  await ddb.send(new PutCommand({
    TableName: TABLE,
    Item: { pk: "REQUEST", sk: `${new Date().toISOString()}#${randomUUID()}`, ...r },
  }));
}

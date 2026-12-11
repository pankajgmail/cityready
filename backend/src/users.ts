// User records, activity, strikes and admin actions.
//
// DynamoDB layout (single table):
//   USER#<sub> / PROFILE        the profile; gsi1pk="USERS", gsi1sk=lastSeenAt (for the admin list)
//   USER#<sub> / ACT#<iso>#<id> activity (metadata only; a short excerpt for moderation events), 90-day TTL
//   USER#<sub> / REQ#<iso>      pointer to the user's county requests (so they're deleted with the account)
import {
  CognitoIdentityProviderClient, AdminDeleteUserCommand, AdminDisableUserCommand, AdminEnableUserCommand,
  AdminUserGlobalSignOutCommand, UserNotFoundException,
} from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "node:crypto";
import type { Activity, AdminStats, AdminUserFilter, AdminUserList, UserProfile } from "@cityready/core";
import { isBootstrapAdmin, type Identity } from "./auth";
import { HttpError } from "./http";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
const cognito = new CognitoIdentityProviderClient({});
const TABLE = () => process.env.TABLE_NAME!;
const POOL = () => process.env.USER_POOL_ID!;
const ACTIVITY_DAYS = 90;
const SEEN_EVERY_MS = 5 * 60_000;

const nowIso = () => new Date().toISOString();
const ttl = (days: number) => Math.floor(Date.now() / 1000) + days * 86400;
const key = (sub: string) => ({ pk: `USER#${sub}`, sk: "PROFILE" });

type Item = Record<string, unknown>;

function toProfile(i: Item): UserProfile {
  const email = String(i.email || "");
  return {
    sub: String(i.sub), email, name: (i.name as string) || undefined,
    provider: (i.provider as UserProfile["provider"]) || "Unknown",
    status: i.status === "blocked" ? "blocked" : "active",
    strikes: Number(i.strikes || 0), flagged: Boolean(i.flagged),
    isAdmin: Boolean(i.isAdmin) || isBootstrapAdmin(email),
    aiCalls: Number(i.aiCalls || 0),
    createdAt: String(i.createdAt), lastSeenAt: String(i.lastSeenAt),
    blockedReason: (i.blockedReason as string) || undefined, blockedAt: (i.blockedAt as string) || undefined,
  };
}

async function getItem(sub: string): Promise<Item | null> {
  const r = await ddb.send(new GetCommand({ TableName: TABLE(), Key: key(sub), ConsistentRead: true }));
  return (r.Item as Item) || null;
}

export async function getUser(sub: string): Promise<UserProfile | null> {
  const i = await getItem(sub);
  return i ? toProfile(i) : null;
}

export async function logActivity(sub: string, a: Omit<Activity, "at">): Promise<void> {
  const at = nowIso();
  await ddb.send(new PutCommand({
    TableName: TABLE(),
    Item: { pk: `USER#${sub}`, sk: `ACT#${at}#${randomUUID().slice(0, 8)}`, at, ...a, ttl: ttl(ACTIVITY_DAYS) },
  }));
}

/** Loads (or registers) the signed-in user and refreshes lastSeenAt. Throws 423 "blocked" if suspended.
 * (Not 403: CloudFront maps every 403 to the site's 404 page.) */
export async function touchUser(id: Identity): Promise<UserProfile & { username: string }> {
  let item = await getItem(id.sub);
  const now = nowIso();
  if (!item) {
    item = {
      ...key(id.sub), sub: id.sub, username: id.username, email: id.email, name: id.name, provider: id.provider,
      status: "active", strikes: 0, flagged: false, isAdmin: false, aiCalls: 0,
      createdAt: now, lastSeenAt: now, gsi1pk: "USERS", gsi1sk: now,
    };
    try {
      await ddb.send(new PutCommand({ TableName: TABLE(), Item: item, ConditionExpression: "attribute_not_exists(pk)" }));
      await logActivity(id.sub, { type: "signup", note: id.provider });
    } catch (e) {
      if ((e as Error).name !== "ConditionalCheckFailedException") throw e;
      item = (await getItem(id.sub))!;
    }
  } else if (Date.now() - Date.parse(String(item.lastSeenAt)) > SEEN_EVERY_MS || item.email !== id.email) {
    await ddb.send(new UpdateCommand({
      TableName: TABLE(), Key: key(id.sub),
      UpdateExpression: "SET lastSeenAt = :n, gsi1sk = :n, email = :e, username = :u" + (id.name ? ", #nm = :nm" : ""),
      ExpressionAttributeValues: { ":n": now, ":e": id.email, ":u": id.username, ...(id.name ? { ":nm": id.name } : {}) },
      ...(id.name ? { ExpressionAttributeNames: { "#nm": "name" } } : {}),
    }));
    item = { ...item, lastSeenAt: now, email: id.email, ...(id.name ? { name: id.name } : {}) };
  }
  const user = toProfile(item);
  if (user.status === "blocked") {
    throw new HttpError(423, "Your CityReady account has been suspended. If you think this is a mistake, please contact support.", "blocked",
      user.blockedReason ? { reason: user.blockedReason } : undefined);
  }
  return { ...user, username: String(item.username || id.username) };
}

/** Records a moderation strike. Returns the new count and whether the user is now flagged. */
export async function addStrike(sub: string, strikesToFlag: number, a: { field: string; category: string; excerpt: string }) {
  const r = await ddb.send(new UpdateCommand({
    TableName: TABLE(), Key: key(sub), UpdateExpression: "ADD strikes :one", ExpressionAttributeValues: { ":one": 1 },
    ReturnValues: "ALL_NEW",
  }));
  const strikes = Number(r.Attributes?.strikes || 0);
  let flagged = Boolean(r.Attributes?.flagged);
  if (!flagged && strikes >= strikesToFlag) {
    await ddb.send(new UpdateCommand({ TableName: TABLE(), Key: key(sub), UpdateExpression: "SET flagged = :t", ExpressionAttributeValues: { ":t": true } }));
    flagged = true;
  }
  await logActivity(sub, { type: "moderation", field: a.field, category: a.category, excerpt: a.excerpt.slice(0, 200) });
  return { strikes, flagged };
}

export async function countAiCall(sub: string, a: { type: "ask" | "review" | "draft"; jurisdiction: string; chars: number }) {
  await Promise.all([
    ddb.send(new UpdateCommand({ TableName: TABLE(), Key: key(sub), UpdateExpression: "ADD aiCalls :one", ExpressionAttributeValues: { ":one": 1 } })),
    logActivity(sub, a),
  ]);
}

export async function saveRequest(sub: string, email: string, r: { place: string; country: string; note?: string }) {
  const at = nowIso();
  const sk = `${at}#${sub}`;
  await ddb.send(new PutCommand({ TableName: TABLE(), Item: { pk: "REQUEST", sk, at, sub, email, ...r } }));
  await ddb.send(new PutCommand({ TableName: TABLE(), Item: { pk: `USER#${sub}`, sk: `REQ#${at}`, requestSk: sk } }));
  await logActivity(sub, { type: "request", chars: r.place.length + (r.note?.length || 0), note: r.place });
}

// ---------------------------------------------------------------- admin

const FILTERS: Record<AdminUserFilter, (u: UserProfile) => boolean> = {
  all: () => true, flagged: (u) => u.flagged, blocked: (u) => u.status === "blocked", admins: (u) => u.isAdmin,
};

/** Lists users, most recently active first. Filtering happens after the query (fine at this scale). */
export async function listUsers(filter: AdminUserFilter = "all", search = "", cursor?: string, pageSize = 50): Promise<AdminUserList> {
  const test = FILTERS[filter] || FILTERS.all;
  const q = search.trim().toLowerCase();
  const users: UserProfile[] = [];
  let start: Record<string, unknown> | undefined = cursor ? JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) : undefined;
  do {
    const r = await ddb.send(new QueryCommand({
      TableName: TABLE(), IndexName: "gsi1", KeyConditionExpression: "gsi1pk = :u",
      ExpressionAttributeValues: { ":u": "USERS" }, ScanIndexForward: false, Limit: 100, ExclusiveStartKey: start,
    }));
    for (const i of r.Items || []) {
      const u = toProfile(i);
      if (test(u) && (!q || u.email.includes(q) || (u.name || "").toLowerCase().includes(q))) users.push(u);
      if (users.length >= pageSize) {
        const last = i as Item;
        const next = { pk: last.pk, sk: last.sk, gsi1pk: last.gsi1pk, gsi1sk: last.gsi1sk };
        return { users, cursor: Buffer.from(JSON.stringify(next)).toString("base64url") };
      }
    }
    start = r.LastEvaluatedKey;
  } while (start);
  return { users };
}

export async function userDetail(sub: string) {
  const user = await getUser(sub);
  if (!user) throw new HttpError(404, "User not found.", "not_found");
  const r = await ddb.send(new QueryCommand({
    TableName: TABLE(), KeyConditionExpression: "pk = :p AND begins_with(sk, :a)",
    ExpressionAttributeValues: { ":p": `USER#${sub}`, ":a": "ACT#" }, ScanIndexForward: false, Limit: 200,
  }));
  const activity = (r.Items || []).map(({ pk: _p, sk: _s, ttl: _t, ...a }) => a as unknown as Activity);
  return { user, activity };
}

let statsCache: { at: number; value: AdminStats } | null = null;
export async function stats(): Promise<AdminStats> {
  if (statsCache && Date.now() - statsCache.at < 60_000) return statsCache.value;
  const today = nowIso().slice(0, 10);
  const s: AdminStats = { users: 0, activeToday: 0, blocked: 0, flagged: 0, aiToday: 0 };
  let start: Record<string, unknown> | undefined;
  do {
    const r = await ddb.send(new QueryCommand({
      TableName: TABLE(), IndexName: "gsi1", KeyConditionExpression: "gsi1pk = :u", ExpressionAttributeValues: { ":u": "USERS" },
      ProjectionExpression: "lastSeenAt, #st, flagged", ExpressionAttributeNames: { "#st": "status" }, ExclusiveStartKey: start,
    }));
    for (const i of r.Items || []) {
      s.users++;
      if (String(i.lastSeenAt).startsWith(today)) s.activeToday++;
      if (i.status === "blocked") s.blocked++;
      if (i.flagged) s.flagged++;
    }
    start = r.LastEvaluatedKey;
  } while (start);
  const g = await ddb.send(new GetCommand({ TableName: TABLE(), Key: { pk: "USAGE#ALL", sk: today } }));
  s.aiToday = Number(g.Item?.n || 0);
  statsCache = { at: Date.now(), value: s };
  return s;
}

async function update(sub: string, expr: string, values: Record<string, unknown>, names?: Record<string, string>): Promise<UserProfile> {
  try {
    const r = await ddb.send(new UpdateCommand({
      TableName: TABLE(), Key: key(sub), UpdateExpression: expr, ExpressionAttributeValues: values,
      ...(names ? { ExpressionAttributeNames: names } : {}), ConditionExpression: "attribute_exists(pk)", ReturnValues: "ALL_NEW",
    }));
    statsCache = null;
    return toProfile(r.Attributes as Item);
  } catch (e) {
    if ((e as Error).name === "ConditionalCheckFailedException") throw new HttpError(404, "User not found.", "not_found");
    throw e;
  }
}

async function cognitoCall(fn: () => Promise<unknown>) {
  try { await fn(); } catch (e) { if (!(e instanceof UserNotFoundException)) throw e; }
}

export async function blockUser(sub: string, reason: string, by: string): Promise<UserProfile> {
  const item = await getItem(sub);
  if (!item) throw new HttpError(404, "User not found.", "not_found");
  if (isBootstrapAdmin(String(item.email))) throw new HttpError(400, "This admin is configured at deploy time and can't be blocked here.");
  const user = await update(sub, "SET #st = :b, blockedReason = :r, blockedAt = :n",
    { ":b": "blocked", ":r": reason.slice(0, 300), ":n": nowIso() }, { "#st": "status" });
  // Disable in Cognito (no new sign-ins or token refreshes) and end all sessions. The API also checks status on every call.
  const Username = String(item.username || sub);
  await cognitoCall(() => cognito.send(new AdminDisableUserCommand({ UserPoolId: POOL(), Username })));
  await cognitoCall(() => cognito.send(new AdminUserGlobalSignOutCommand({ UserPoolId: POOL(), Username })));
  await logActivity(sub, { type: "blocked", by, note: reason.slice(0, 300) });
  return user;
}

export async function unblockUser(sub: string, by: string): Promise<UserProfile> {
  const item = await getItem(sub);
  if (!item) throw new HttpError(404, "User not found.", "not_found");
  const user = await update(sub, "SET #st = :a REMOVE blockedReason, blockedAt", { ":a": "active" }, { "#st": "status" });
  await cognitoCall(() => cognito.send(new AdminEnableUserCommand({ UserPoolId: POOL(), Username: String(item.username || sub) })));
  await logActivity(sub, { type: "unblocked", by });
  return user;
}

export async function clearStrikes(sub: string, by: string): Promise<UserProfile> {
  const user = await update(sub, "SET strikes = :z, flagged = :f", { ":z": 0, ":f": false });
  await logActivity(sub, { type: "strikes_cleared", by });
  return user;
}

export async function setAdmin(sub: string, admin: boolean, by: string): Promise<UserProfile> {
  const item = await getItem(sub);
  if (!item) throw new HttpError(404, "User not found.", "not_found");
  if (!admin && isBootstrapAdmin(String(item.email))) throw new HttpError(400, "This admin is configured at deploy time and can't be removed here.");
  const user = await update(sub, "SET isAdmin = :a", { ":a": admin });
  await logActivity(sub, { type: admin ? "admin_granted" : "admin_revoked", by });
  return user;
}

/** Deletes the user's profile, activity and county requests, and the Cognito user. */
export async function deleteUser(sub: string, username: string): Promise<void> {
  const keys: { pk: string; sk: string }[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const r = await ddb.send(new QueryCommand({
      TableName: TABLE(), KeyConditionExpression: "pk = :p", ExpressionAttributeValues: { ":p": `USER#${sub}` }, ExclusiveStartKey: start,
    }));
    for (const i of r.Items || []) {
      keys.push({ pk: String(i.pk), sk: String(i.sk) });
      if (i.requestSk) keys.push({ pk: "REQUEST", sk: String(i.requestSk) });
    }
    start = r.LastEvaluatedKey;
  } while (start);
  for (let i = 0; i < keys.length; i += 25) {
    await ddb.send(new BatchWriteCommand({ RequestItems: { [TABLE()]: keys.slice(i, i + 25).map((Key) => ({ DeleteRequest: { Key } })) } }));
  }
  await cognitoCall(() => cognito.send(new AdminDeleteUserCommand({ UserPoolId: POOL(), Username: username })));
  statsCache = null;
}

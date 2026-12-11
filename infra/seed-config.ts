// Publishes config/ to AWS: app + jurisdiction docs to DynamoDB, knowledge bases to S3.
// Usage: TABLE_NAME=... DATA_BUCKET=... AWS_REGION=us-east-2 tsx infra/seed-config.ts
// The API caches config for 60 s and CloudFront for 5 min, so changes go live within ~6 minutes.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const { TABLE_NAME, DATA_BUCKET } = process.env;
if (!TABLE_NAME || !DATA_BUCKET) throw new Error("Set TABLE_NAME and DATA_BUCKET");

const root = join(import.meta.dirname, "..", "config");
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});
const now = new Date().toISOString();

async function putDoc(sk: string, doc: unknown) {
  await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: { pk: "CONFIG", sk, doc: JSON.stringify(doc), updatedAt: now } }));
  console.log(`  dynamodb CONFIG/${sk}`);
}

const app = JSON.parse(readFileSync(join(root, "app.json"), "utf8"));
await putDoc("app", app);

for (const { id } of app.jurisdictions as { id: string }[]) {
  const file = join(root, "jurisdictions", `${id}.json`);
  if (!existsSync(file)) continue;
  const j = JSON.parse(readFileSync(file, "utf8"));
  await putDoc(`jurisdiction#${id}`, j);
  const kbFile = join(root, `kb-${id}.json`);
  if (j.ai?.kb?.key && existsSync(kbFile)) {
    await s3.send(new PutObjectCommand({
      Bucket: DATA_BUCKET, Key: j.ai.kb.key, Body: readFileSync(kbFile), ContentType: "application/json",
    }));
    console.log(`  s3 ${j.ai.kb.key}`);
  }
}
console.log("Config published.");

// Hapus SEMUA objek di prefix backups/ pada bucket akun 1 (bucket gambar).
// Dipakai sekali untuk membebaskan kuota setelah backup dipindah ke akun 2.
//
// Default dry-run. Jalankan dengan --execute untuk benar-benar menghapus.
// Aman: hanya menyentuh prefix "backups/" dan hanya di akun pertama.
import { S3Client, ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { readFileSync } from "node:fs";

const ENV_PATH = "/home/ryukomik/ryukomik/.env.local";
const PREFIX = "backups/";
const EXECUTE = process.argv.includes("--execute");

function loadEnv() {
  const env = {};
  for (const line of readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0 && !line.trim().startsWith("#")) {
      env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

const env = loadEnv();
const client = new S3Client({
  region: "auto",
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
});
const bucket = env.R2_BUCKET_NAME;

const keys = [];
let bytes = 0;
let token;
do {
  const res = await client.send(
    new ListObjectsV2Command({ Bucket: bucket, Prefix: PREFIX, MaxKeys: 1000, ContinuationToken: token }),
  );
  for (const obj of res.Contents || []) {
    keys.push({ Key: obj.Key });
    bytes += obj.Size || 0;
  }
  token = res.IsTruncated ? res.NextContinuationToken : undefined;
} while (token);

console.log(`bucket akun 1: ${keys.length} objek di ${PREFIX} = ${(bytes / 1e6).toFixed(1)} MB`);
keys.slice(0, 5).forEach((k) => console.log(`  contoh: ${k.Key}`));

if (!EXECUTE) {
  console.log("DRY-RUN. Tambahkan --execute untuk menghapus.");
  process.exit(0);
}

let deleted = 0;
for (let i = 0; i < keys.length; i += 500) {
  const batch = keys.slice(i, i + 500);
  const res = await client.send(
    new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: batch, Quiet: true } }),
  );
  deleted += batch.length;
  if (res.Errors?.length) console.log(`  error batch ${i}: ${JSON.stringify(res.Errors.slice(0, 3))}`);
}
console.log(`terhapus: ${deleted} objek`);

// Hitung ulang sisa objek di prefix itu sebagai bukti.
let left = 0;
token = undefined;
do {
  const res = await client.send(
    new ListObjectsV2Command({ Bucket: bucket, Prefix: PREFIX, MaxKeys: 1000, ContinuationToken: token }),
  );
  left += (res.Contents || []).length;
  token = res.IsTruncated ? res.NextContinuationToken : undefined;
} while (token);
console.log(`sisa objek di ${PREFIX}: ${left}`);

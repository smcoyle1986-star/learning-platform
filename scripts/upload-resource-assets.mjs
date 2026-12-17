import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import catalogue from "../lib/free-resources/resource-catalogue/catalogue-downloads.json" with { type: "json" };
import legacyChecksums from "./12-card-pdf-checksums.json" with { type: "json" };

const PRODUCTION = { ref: "tsccyjrniiamnwgrtvpw", url: "https://tsccyjrniiamnwgrtvpw.supabase.co" };
const BUCKETS = { catalogue: { name: "resource-downloads", isPublic: false }, legacy: { name: "free-resources", isPublic: true } };
const args = process.argv.slice(2);
const mode = args.shift();
const option = (name) => args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);
const apply = args.includes("--apply");
const target = option("--target");
const sourceRoot = option("--source-root");
const backupDirectory = option("--backup-dir");
const confirmation = option("--confirm-production-write");

if (!["catalogue", "legacy"].includes(mode)) {
  throw new Error("Choose catalogue or legacy. The default action is a local checksum-verified dry run.");
}
if (target !== "production") throw new Error("Set --target=production explicitly; no other project is accepted by this release script.");
if (apply && confirmation !== "I_APPROVE_PRODUCTION_STORAGE_WRITES") {
  throw new Error("Production writes require --confirm-production-write=I_APPROVE_PRODUCTION_STORAGE_WRITES.");
}
if (apply && (!backupDirectory || !path.isAbsolute(backupDirectory))) {
  throw new Error("Applied uploads require an absolute --backup-dir outside the repository.");
}

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
async function fileHash(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}
async function walk(directory, visit) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath, visit);
    else if (entry.isFile()) await visit(fullPath);
  }
}

let assets;
if (mode === "catalogue") {
  if (!sourceRoot || !path.isAbsolute(sourceRoot)) throw new Error("Catalogue dry runs require an absolute --source-root.");
  const roots = [
    "Classendo Spelling and Vocabulary",
    "Classendo Guided English Writing",
    "Classendo Reading Comprehension",
  ].map((name) => path.join(sourceRoot, name));
  const names = new Set(Object.values(catalogue).map((asset) => asset.filename));
  const sources = new Map();
  for (const root of roots) await walk(root, async (filePath) => {
    if (names.has(path.basename(filePath))) {
      const candidates = sources.get(path.basename(filePath)) ?? [];
      candidates.push(filePath);
      sources.set(path.basename(filePath), candidates);
    }
  });
  assets = [];
  for (const [fileId, asset] of Object.entries(catalogue)) {
    const candidates = sources.get(asset.filename) ?? [];
    const expected = path.basename(asset.objectKey).split(".")[0];
    let source;
    for (const candidate of candidates) if (await fileHash(candidate) === expected) { source = candidate; break; }
    if (!source) throw new Error(`Missing or checksum-mismatched catalogue source: ${fileId}`);
    assets.push({ fileId, objectKey: asset.objectKey, filename: asset.filename, source, checksum: expected });
  }
} else {
  const source = path.resolve("public/free-resources");
  assets = [];
  for (const [filename, checksum] of Object.entries(legacyChecksums)) {
    const filePath = path.join(source, filename);
    if (await fileHash(filePath) !== checksum) throw new Error(`Corrected lesson-pack checksum mismatch: ${filename}`);
    assets.push({ objectKey: `12-card-packs/${filename}`, filename, source: filePath, checksum });
  }
}

const sizes = await Promise.all(assets.map(async (asset) => (await stat(asset.source)).size));
const bytes = sizes.reduce((sum, size) => sum + size, 0);
console.log(`Verified ${assets.length} ${mode} files (${bytes} bytes); largest ${Math.max(...sizes)} bytes.`);
console.log("Local source checksums match the committed manifest. No storage connection or write occurred.");
if (!apply) process.exit(0);

if (process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== PRODUCTION.url) {
  throw new Error("Production target mismatch; NEXT_PUBLIC_SUPABASE_URL is not the approved production project.");
}
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required at runtime; do not place it in this repository.");
let claims;
try { claims = JSON.parse(Buffer.from(serviceKey.split(".")[1], "base64url").toString("utf8")); }
catch { throw new Error("The supplied service credential is not a valid Supabase JWT."); }
if (claims.ref !== PRODUCTION.ref || claims.role !== "service_role") throw new Error("The supplied credential does not match the production service role.");

const resolvedBackup = backupDirectory && path.resolve(backupDirectory);
if (resolvedBackup === process.cwd() || resolvedBackup.startsWith(`${process.cwd()}${path.sep}`)) {
  throw new Error("The backup directory must be outside the repository.");
}
const admin = createClient(PRODUCTION.url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const bucket = BUCKETS[mode];
const { data: bucketInfo, error: bucketError } = await admin.storage.getBucket(bucket.name);
if (bucketError || bucketInfo?.public !== bucket.isPublic) {
  throw new Error(`Bucket ${bucket.name} is missing or has the wrong public/private setting.`);
}
if (mode === "legacy") await mkdir(path.join(resolvedBackup, "12-card-packs"), { recursive: true, mode: 0o700 });

const backupManifest = [];
const failures = [];
let uploaded = 0;
let skipped = 0;
let next = 0;
async function worker() {
  while (next < assets.length) {
    const asset = assets[next++];
    const storage = admin.storage.from(bucket.name);
    const existing = await storage.download(asset.objectKey);
    if (!existing.error && existing.data) {
      const oldBytes = Buffer.from(await existing.data.arrayBuffer());
      const oldHash = sha256(oldBytes);
      if (oldHash === asset.checksum) { skipped++; continue; }
      if (mode === "catalogue") {
        failures.push(`${asset.filename}: existing catalogue object has a different checksum; refusing to overwrite it`);
        continue;
      }
      if (mode === "legacy") {
        const backupPath = path.join(resolvedBackup, "12-card-packs", asset.filename);
        let existingBackup;
        try { existingBackup = await readFile(backupPath); }
        catch (error) { if (error.code !== "ENOENT") throw error; }
        if (existingBackup && sha256(existingBackup) !== oldHash) {
          failures.push(`${asset.filename}: existing backup checksum differs from the object being replaced`);
          continue;
        }
        if (!existingBackup) await writeFile(backupPath, oldBytes, { flag: "wx", mode: 0o600 });
        backupManifest.push({ objectKey: asset.objectKey, backupPath, sha256: oldHash, bytes: oldBytes.byteLength });
      }
    } else if (mode === "legacy") {
      failures.push(`${asset.filename}: existing production object could not be backed up`);
      continue;
    }

    const content = await readFile(asset.source);
    const { error } = await storage.upload(asset.objectKey, content, {
      contentType: asset.filename.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      cacheControl: "3600",
      upsert: true,
    });
    if (error) { failures.push(`${asset.filename}: upload failed`); continue; }
    const verified = await storage.download(asset.objectKey);
    if (verified.error || !verified.data || sha256(Buffer.from(await verified.data.arrayBuffer())) !== asset.checksum) {
      failures.push(`${asset.filename}: remote checksum verification failed`);
      continue;
    }
    uploaded++;
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
if (backupManifest.length) {
  const manifestPath = path.join(resolvedBackup, "12-card-packs-manifest.json");
  let previousManifest = [];
  try { previousManifest = JSON.parse(await readFile(manifestPath, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const manifestByObject = new Map(previousManifest.map((entry) => [entry.objectKey, entry]));
  for (const entry of backupManifest) manifestByObject.set(entry.objectKey, entry);
  await writeFile(manifestPath, JSON.stringify([...manifestByObject.values()], null, 2), { mode: 0o600 });
}
console.log(JSON.stringify({ uploaded, alreadyVerified: skipped, failures: failures.length, backedUpLegacyObjects: backupManifest.length }));
if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
}

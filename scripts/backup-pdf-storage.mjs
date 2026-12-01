import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const buckets = ["fontex-documents", "class-materials"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const sha256 = /^[a-f0-9]{64}$/;
const pageSize = 100;

function serverKey(key) {
  if (key?.startsWith("sb_secret_")) return true;
  try {
    const payload = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

function storage(mode, env) {
  assert.ok(mode === "backup" || mode === "restore", "Usa backup o restore.");
  const url = new URL(env.FONTEX_STORAGE_URL ?? "");
  assert.ok(url.pathname === "/" && !url.username && !url.password && !url.search && !url.hash, "Usa la URL base de Supabase.");
  const local = ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
  assert.ok(local || url.protocol === "https:", "El origen remoto requiere HTTPS.");
  assert.ok(mode === "backup" || (local && url.protocol === "http:"), "La restauración de ensayo solo admite Supabase local por HTTP.");
  assert.ok(serverKey(env.FONTEX_STORAGE_KEY), "Usa una clave de servidor en FONTEX_STORAGE_KEY.");
  return createClient(url.href, env.FONTEX_STORAGE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  }).storage;
}

async function* pdfPaths(bucket, prefix = "") {
  for (let offset = 0;; offset += pageSize) {
    const { data, error } = await bucket.list(prefix, { limit: pageSize, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw Error("No se pudo enumerar el bucket.");
    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) yield* pdfPaths(bucket, path);
      else if (/\.pdf$/i.test(path)) yield path;
    }
    if (data.length < pageSize) break;
  }
}

async function download(bucket, path) {
  const { data, error } = await bucket.download(path);
  if (error) throw Error("No se pudo leer un PDF de Storage.");
  return Buffer.from(await data.arrayBuffer());
}

async function backup(client, destination) {
  await mkdir(destination, { mode: 0o700 });
  const entries = [];
  const saved = new Set();
  for (const name of buckets) {
    const bucket = client.from(name);
    for await (const path of pdfPaths(bucket)) {
      const bytes = await download(bucket, path);
      const checksum = hash(bytes);
      if (!saved.has(checksum)) {
        await writeFile(resolve(destination, checksum), bytes, { flag: "wx", mode: 0o600 });
        saved.add(checksum);
      }
      entries.push({ bucket: name, path, bytes: bytes.length, sha256: checksum });
    }
  }
  const manifest = JSON.stringify({ version: 1, createdAt: new Date().toISOString(), entries }, null, 2);
  await writeFile(resolve(destination, "manifest.json"), manifest, { flag: "wx", mode: 0o600 });
  await writeFile(resolve(destination, "manifest.sha256"), hash(manifest), { flag: "wx", mode: 0o600 });
  return entries.length;
}

async function readObject(directory, entry) {
  const bytes = await readFile(resolve(directory, entry.sha256));
  assert.ok(bytes.length === entry.bytes && hash(bytes) === entry.sha256, "El contenido del PDF no coincide con el manifiesto.");
  return bytes;
}

async function restore(client, directory) {
  const manifest = await readFile(resolve(directory, "manifest.json"));
  assert.equal(hash(manifest), (await readFile(resolve(directory, "manifest.sha256"), "utf8")).trim(), "El manifiesto no coincide con su checksum.");
  const { version, entries } = JSON.parse(manifest.toString("utf8"));
  assert.ok(version === 1 && Array.isArray(entries), "Formato de respaldo desconocido.");
  const paths = new Set();
  for (const entry of entries) {
    assert.ok(
      buckets.includes(entry.bucket) && typeof entry.path === "string" && /\.pdf$/i.test(entry.path) &&
      entry.path.split("/").every((part) => part && part !== "." && part !== ".." && !/[\\\x00-\x1f]/.test(part)) &&
      typeof entry.sha256 === "string" && sha256.test(entry.sha256) && Number.isSafeInteger(entry.bytes) && entry.bytes > 0,
      "Entrada de manifiesto inválida.",
    );
    const key = `${entry.bucket}/${entry.path}`;
    assert.ok(!paths.has(key), "El manifiesto repite una ruta.");
    paths.add(key);
    await readObject(directory, entry);
  }
  // Check for conflicts before the first write. Re-running after a partial restore is safe.
  const missing = [];
  for (const entry of entries) {
    const bucket = client.from(entry.bucket);
    const { data: exists, error } = await bucket.exists(entry.path);
    if (exists) assert.equal(hash(await download(bucket, entry.path)), entry.sha256, "Ya existe un PDF distinto en el destino.");
    else {
      const status = Number(error?.statusCode ?? error?.status);
      if (error && status !== 404) throw Error("No se pudo comprobar el destino de un PDF.");
      missing.push(entry);
    }
  }
  for (const entry of missing) {
    const bucket = client.from(entry.bucket);
    const bytes = await readObject(directory, entry);
    const { error } = await bucket.upload(entry.path, bytes, { contentType: "application/pdf", upsert: false });
    if (error) throw Error("No se pudo restaurar un PDF sin sobrescribir. Revisa el destino y reintenta.");
    assert.equal(hash(await download(bucket, entry.path)), entry.sha256, "Storage devolvió un PDF restaurado distinto.");
  }
  return entries.length;
}

export async function transferPdfStorage(mode, directory, env = process.env) {
  assert.ok(directory, "Indica el directorio del respaldo.");
  const client = storage(mode, env);
  for (const name of buckets) {
    const { data, error } = await client.getBucket(name);
    assert.ok(!error && data && data.public === false, "Comprueba los permisos y que ambos buckets de PDF sean privados.");
  }
  const destination = resolve(directory);
  return mode === "backup" ? backup(client, destination) : restore(client, destination);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [, , mode, directory] = process.argv;
  const count = await transferPdfStorage(mode, directory);
  console.log(`PDF verificados: ${count}`);
}

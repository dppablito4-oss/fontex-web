// @vitest-environment node
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { transferPdfStorage } from "./backup-pdf-storage.mjs";

it("backs up both buckets and restores exact PDF bytes without overwriting or contacting a hosted target", async () => {
  const folder = await mkdtemp(join(tmpdir(), "fontex-pdf-"));
  const snapshot = join(folder, "snapshot");
  const pdf = await readFile(new URL("../public/demo/guia-fracciones.pdf", import.meta.url));
  const backupRoute = "class-materials/classroom/teacher/lesson.pdf";
  const files = new Map([[backupRoute, pdf], ["fontex-documents/owner/guide.pdf", pdf]]);
  const uploads = [];
  const server = createServer(async (request, response) => {
    const path = request.url?.replace("/storage/v1/object/", "");
    const json = (status, value) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
    if (request.url.startsWith("/storage/v1/bucket/")) return json(200, { public: false });
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    if (path.startsWith("list/")) {
      const name = path.slice(5);
      const { prefix } = JSON.parse(Buffer.concat(chunks).toString());
      const directory = prefix ? `${name}/${prefix}/` : `${name}/`;
      const entries = [...files.keys()].filter((key) => key.startsWith(directory)).map((key) => {
        const [part, child] = key.slice(directory.length).split("/");
        return { name: part, id: child ? null : "object" };
      });
      return json(200, entries);
    }
    if (request.method === "POST") {
      uploads.push({ path, upsert: request.headers["x-upsert"] });
      files.set(path, Buffer.concat(chunks));
      return json(200, { Key: path });
    }
    const bytes = files.get(path);
    if (!bytes) return json(404, { message: "Not found" });
    return response.writeHead(200, { "Content-Type": "application/pdf" }).end(request.method === "HEAD" ? undefined : bytes);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const env = { FONTEX_STORAGE_URL: `http://127.0.0.1:${server.address().port}`, FONTEX_STORAGE_KEY: "sb_secret_fixture" };
  try {
    await expect(transferPdfStorage("backup", snapshot, { ...env, FONTEX_STORAGE_KEY: "sb_publishable_fixture" }))
      .rejects.toThrow("clave de servidor");
    expect(await transferPdfStorage("backup", snapshot, env)).toBe(2);
    expect(uploads).toHaveLength(0);
    files.clear();
    expect(await transferPdfStorage("restore", snapshot, env)).toBe(2);
    expect(files.get(backupRoute)).toEqual(pdf);
    expect(uploads).toHaveLength(2);
    expect(uploads.every((upload) => upload.upsert === "false")).toBe(true);
    expect(await transferPdfStorage("restore", snapshot, env)).toBe(2);
    expect(uploads).toHaveLength(2);

    files.set(backupRoute, Buffer.from("existing object"));
    await expect(transferPdfStorage("restore", snapshot, env)).rejects.toThrow("Ya existe un PDF distinto");
    expect(uploads).toHaveLength(2);
    const { entries } = JSON.parse(await readFile(join(snapshot, "manifest.json"), "utf8"));
    await writeFile(join(snapshot, entries[0].sha256), "damaged bytes");
    await expect(transferPdfStorage("restore", snapshot, env)).rejects.toThrow("no coincide con el manifiesto");
    await expect(transferPdfStorage("restore", snapshot, { ...env, FONTEX_STORAGE_URL: "https://production.invalid" }))
      .rejects.toThrow("solo admite Supabase local");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(folder, { force: true, recursive: true });
  }
});

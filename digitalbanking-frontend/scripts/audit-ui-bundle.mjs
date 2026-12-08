import { readFile, readdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import path from "node:path";

// Run after the production build. Count the whole login path, not just entry.js.
const dist = path.resolve("dist");
const html = await readFile(path.join(dist, "index.html"), "utf8");
const entry = html.match(/src="([^"]+\.js)"/)?.[1]?.replace(/^\//, "");
if (!entry) throw new Error("Production entry not found; build first.");
const names = await readdir(path.join(dist, "assets"));
const auth = names.find((name) => /^AuthApiApp-.*\.js$/.test(name));
if (!auth) throw new Error("Auth chunk not found.");
const seen = new Set();
async function collect(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const source = await readFile(path.join(dist, file), "utf8");
  for (const match of source.matchAll(
    /(?:import|export)\b[^;]*?\bfrom\s*["'](\.\/?[^"']+\.js)["']|import\s*["'](\.\/?[^"']+\.js)["']/g,
  ))
    await collect(
      path.posix.normalize(
        path.posix.join(path.posix.dirname(file), match[1] || match[2]),
      ),
    );
}
await collect(entry);
await collect(`assets/${auth}`);
const files = await Promise.all(
  [...seen].sort().map(async (file) => {
    const bytes = await readFile(path.join(dist, file));
    return { file, bytes: bytes.length, gzipBytes: gzipSync(bytes).length };
  }),
);
console.log(
  JSON.stringify(
    {
      scope:
        "Entry + AuthApiApp + recursive static JS imports; excludes CSS/artwork and authenticated lazy features. Build measurement, not network latency or Core Web Vitals.",
      files,
      bytes: files.reduce((sum, file) => sum + file.bytes, 0),
      gzipBytes: files.reduce((sum, file) => sum + file.gzipBytes, 0),
      deferredFeatureChunks: names.filter((name) =>
        /^V1(?:CustomerDashboard|StaffWorkspace)-.*\.js$/.test(name),
      ),
    },
    null,
    2,
  ),
);

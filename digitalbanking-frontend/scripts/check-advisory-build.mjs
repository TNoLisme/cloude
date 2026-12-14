import { readFile, readdir } from "node:fs/promises";

// Component tests stub import.meta.env. Check the actual CD output as well.
const assets = new URL("../dist/assets/", import.meta.url);
const scripts = (await readdir(assets)).filter((name) => name.endsWith(".js"));
const bundles = await Promise.all(
  scripts.map((file) => readFile(new URL(file, assets), "utf8")),
);
if (
  !bundles.some(
    (source) =>
      source.includes("/transfer-risk-assessment") &&
      source.includes("scenarios-v4"),
  )
) {
  throw new Error("Missing transfer advisory v4 in the production build");
}

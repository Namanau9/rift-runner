import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const files = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/mark.svg",
  ...readdirSync("dist/assets").map((x) => "/assets/" + x),
];
const revision = createHash("sha256");
for (const path of files.slice(1)) revision.update(readFileSync("dist" + path));
const sw = readFileSync("worker.js", "utf8");
writeFileSync(
  "dist/sw.js",
  "const files=" +
    JSON.stringify(files) +
    ',cacheName="runner-' +
    revision.update(sw).digest("hex").slice(0, 16) +
    '";\n' +
    sw,
);

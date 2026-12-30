import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE_FILE = fileURLToPath(new URL("../src/workers/service-worker.js", import.meta.url));

// Emits sw.js with the list of files that the build needs offline.
// The index.html is inlined, so the cached files and the index.html are always from the same build
export default function serviceWorker() {
  let config;

  return {
    name: "service-worker",
    apply: "build",
    configResolved(resolvedConfig) {
      config = resolvedConfig;
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        // Worker builds don't have an index.html
        const indexHtml = bundle["index.html"]?.source.toString();
        if (!indexHtml) return;

        const hash = createHash("sha256").update(indexHtml);
        // Folders are left out, they only have the screenshots of the install dialog
        const publicFiles = readdirSync(config.publicDir, { withFileTypes: true })
          .filter(entry => entry.isFile() && entry.name !== "404.html" && !entry.name.startsWith("."))
          .map(entry => entry.name);
        for (const name of publicFiles) hash.update(readFileSync(join(config.publicDir, name)));

        const builtFiles = Object.keys(bundle).filter(name => name !== "index.html" && !name.endsWith(".map"));
        const files = [...builtFiles, ...publicFiles].sort().map(name => config.base + name);
        const source = readFileSync(SOURCE_FILE, "utf8");
        const version = hash.update(files.join()).update(source).digest("hex").slice(0, 12);

        const build = JSON.stringify({ base: config.base, version, files, indexHtml });
        this.emitFile({ type: "asset", fileName: "sw.js", source: `self.__OFFLINE_BUILD__ = ${build};\n${source}` });
      },
    },
  };
}

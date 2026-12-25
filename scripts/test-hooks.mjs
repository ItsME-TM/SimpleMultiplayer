// Lets `node --test` load the app's TypeScript: adds the ".ts" that the app's imports leave out,
// resolves "@/..." like tsconfig.json, and skips "server-only", which only Next understands.
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

export async function resolve(specifier, context, next) {
  if (specifier === "server-only") {
    return { url: "data:text/javascript,", shortCircuit: true };
  }
  let base = null;
  if (specifier.startsWith("@/")) {
    base = path.join(src, specifier.slice(2));
  } else if (/^\.{1,2}\//.test(specifier) && context.parentURL?.startsWith("file:")) {
    base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (base && !existsSync(base) && existsSync(`${base}.ts`)) {
    return next(pathToFileURL(`${base}.ts`).href, context);
  }
  return next(specifier, context);
}

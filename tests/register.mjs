// Lets Node's own test runner load the app's TypeScript: resolves "@/..." and
// imports without an extension, which Next.js otherwise does.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const isAlias = specifier.startsWith("@/");
    if (isAlias || specifier.startsWith(".")) {
      const url = isAlias
        ? new URL(specifier.slice(2), root)
        : new URL(specifier, context.parentURL);
      const file = new URL(`${url.href}.ts`);
      if (existsSync(fileURLToPath(file))) return nextResolve(file.href, context);
    }
    return nextResolve(specifier, context);
  },
});

import path from "node:path";
import type { SuiteName } from "../types.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const RESULTS_DIR = path.join(ROOT, "results");

export function parseArgs(): {
  suite: SuiteName;
  resume: boolean;
  aipexOnly: boolean;
  outDir: string;
  only?: Set<string>;
} {
  const args = process.argv.slice(2);
  let suite: SuiteName = "pilot";
  let resume = false;
  let aipexOnly = false;
  let outDir = RESULTS_DIR;
  let only: Set<string> | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--suite" && args[i + 1]) {
      suite = args[++i] as SuiteName;
    } else if (args[i] === "--aipex-only") {
      aipexOnly = true;
    } else if (args[i] === "--out-dir" && args[i + 1]) {
      outDir = path.resolve(args[++i]);
    } else if (args[i] === "--resume") {
      resume = true;
    } else if (args[i] === "--only" && args[i + 1]) {
      only = new Set(
        args[++i]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }
  }
  if (aipexOnly && outDir === RESULTS_DIR)
    throw new Error("--aipex-only requires a separate --out-dir");
  return { suite, resume, only, aipexOnly, outDir };
}

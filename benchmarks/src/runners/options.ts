import path from "node:path";
import type { SuiteName } from "../types.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const RESULTS_DIR = path.join(ROOT, "results");

export function parseArgs(): {
  suite: SuiteName;
  resume: boolean;
  aipexOnly: boolean;
  toolProfile?: "15" | "18" | "25";
  outDir: string;
  only?: Set<string>;
} {
  const args = process.argv.slice(2);
  let suite: SuiteName = "pilot";
  let resume = false;
  let aipexOnly = false;
  let toolProfile: "15" | "18" | "25" | undefined;
  let outDir = RESULTS_DIR;
  let only: Set<string> | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--suite" && args[i + 1]) {
      suite = args[++i] as SuiteName;
    } else if (args[i] === "--aipex-only") {
      aipexOnly = true;
    } else if (args[i] === "--tool-profile") {
      const value = args[++i];
      if (value !== "15" && value !== "18" && value !== "25")
        throw new Error("--tool-profile must be 15, 18, or 25");
      toolProfile = value;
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
  if (toolProfile && !aipexOnly)
    throw new Error("--tool-profile requires --aipex-only");
  return { suite, resume, only, aipexOnly, outDir, toolProfile };
}

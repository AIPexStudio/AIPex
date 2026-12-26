import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
    pool: "threads",
    sequence: {
      concurrent: false,
    },
    include: ["src/**/*.puppeteer.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
  },
});

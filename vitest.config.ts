import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // tsconfig keeps JSX for Next to compile; the page tests need it compiled here.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: ["src/**/tests/**/*.test.ts", "src/**/*.test.ts"],
    setupFiles: ["src/test/setup.ts"],
    pool: "forks",
    // Every test file resets the same shared Postgres database in its
    // beforeEach, so parallel files race each other's fixtures. Serialize.
    fileParallelism: false,
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});

import { defineConfig } from "vitest/config";

// Handbook §5.2 DoD — unit tests for money/access/date logic. These target pure logic and
// db-mocked modules only, so plain Node is enough; no jsdom/browser environment needed.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});

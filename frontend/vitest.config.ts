/** Vitest yapilandirmasi — saf (DOM'suz) birim testleri icin. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    reporters: "default",
  },
});

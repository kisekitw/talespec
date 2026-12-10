import path from "node:path";
import { defineConfig } from "vitest/config";

// Live facilitator evaluations: they call a real model, so they run only with `npm run eval:facilitator`.
export default defineConfig({
  test: { environment: "node", include: ["evals/**/*.eval.ts"], fileParallelism: false },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
});

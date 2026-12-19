import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
  accountId: "1421ef1bb4fa107c5bd44d89eebb58fe",
  worker: {
    name: "j1-quiz-fighter",
    entrypoint: "worker/index.ts",
    compatibilityDate: "2026-12-19",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
    assets: {
      runWorkerFirst: ["/ws", "/healthz", "/api/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      QF_HUB: bindings.durableObject({
        worker: "j1-quiz-fighter",
        exportName: "QuizFighterHub",
      }),
    },
    exports: {
      QuizFighterHub: exports.durableObject({ storage: "sqlite" }),
    },
  },
});

import { defineWranglerConfig } from "wrangler/experimental-config";

export default defineWranglerConfig({
  assetsDirectory: "./dist-cf",
  uploadSourceMaps: true,
  dev: {
    port: 8788,
  },
  types: {
    generate: false,
  },
});

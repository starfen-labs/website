// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import properNames from "./integrations/proper-names.mjs";
import modulePreload from "./integrations/module-preload.mjs";

const site = "https://starfenlabs.com";

export default defineConfig({
  site,
  // Cloudflare adds the slash itself, and the preview then shows the site's own 404 for any address.
  trailingSlash: "ignore",
  integrations: [sitemap(), properNames(), modulePreload()],
  build: { inlineStylesheets: "always" },
  // Without targets, Safari before 18 loses the glass's -webkit- prefix, and before 16.4 the phone layouts.
  vite: { build: { cssTarget: ["chrome111", "edge111", "firefox114", "safari15", "ios15"] } },
});

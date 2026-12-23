# Starfen website

The website of [Starfen](https://github.com/starfen-labs/starfen), at [starfenlabs.com](https://starfenlabs.com). It's built with [Astro](https://astro.build) and served as static files by Cloudflare Workers.

## Develop

It needs Node 26 or newer.

| Command | What it does |
| --- | --- |
| `npm install` | Installs what the site is built with. |
| `npm run dev` | Serves the site at http://localhost:4321. |
| `npm run check` | Checks the types. |
| `npm run lint` | Checks the rules on the sources, in `lint/`. |
| `npm run build` | Builds the site into `dist/`. |
| `npm test` | Checks the built pages, in `tests/`. Run it after a build. |

Run `git config core.hooksPath .githooks` once, and each commit's title is checked.

## Deploy

Cloudflare Workers serves `dist/` as static assets, as `wrangler.jsonc` says. With Workers Builds connected to this repository, the build command is `npm run build`, and the deploy command is `npx wrangler deploy`.

## License

[MIT](LICENSE)

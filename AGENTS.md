# Working on the website

- Read `README.md`. Before changing how anything looks, read the brand skill of the `starfen` plugin.
- Copy is English, in plain words and sentence case. Say only what Starfen does today, and check it in the [starfen](https://github.com/starfen-labs/starfen) code: its README can lag behind. Never promise more than its roadmap.
- Every page has one `h1`, a title of 20 to 65 characters, and a description of 70 to 165. `npm test` checks them, with the rest of what search engines and link previews read.
- Motion uses the springs in `global.css`, never linear, and stops with `prefers-reduced-motion`. What glides in starts unseen only under the `reveal` class, so it shows without scripts and with less motion; `npm test` checks it.
- Comments are at most two lines, and few: a line of comments for every ten of code at most. Say why, not what the code says. `npm run lint` checks both.
- Proper names never break across lines. The build joins their words with no-break spaces, from the list in `integrations/proper-names.txt`; when the copy gets a new name, add a line there.
- Titles and introductions break where their sense does, chosen with `.verse` (a line of its own) and `.sentence` (a phrase kept whole). No middle dots between facts, no arrows after a link's words, no words in capitals. `npm test` checks these.
- Before a pull request, run `npm run check && npm run lint && npm run build && npm test`, and look at the pages at the width of a phone and of a desktop.
- Commits and pull request titles follow Conventional Commits, in 72 characters at most. Run `git config core.hooksPath .githooks` once, and each commit's title is checked.

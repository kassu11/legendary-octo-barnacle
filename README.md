# Legendary Octo Barnacle

LOB is a lightweight wrapper around **AniList**, **MyAnimeList** and **AnimeThemes** APIs. I built it mostly for myself, and I consider it done. I will still make small improvements and add features when I need them.

And yes, the name is just a random one that GitHub suggested for the repo. I'm lazy, get off my case.

**[Open LOB](https://kassu11.github.io/legendary-octo-barnacle)**

![A media page in LOB with scores from AniList and MyAnimeList](public/screenshots/wide-media.jpg)

---

Ofc you are welcome to use it too, just don't expect every AniList feature. For example, there are no forums, because I never use them. Very Finnish of me, I know.

If something is missing, the code is under the [MIT license](LICENSE). Clone the repo and ask an AI to add it. [AGENTS.md](AGENTS.md) explains the codebase, so that should be pretty painless. If you don't want to blindly trust AI, there is more about development [at the bottom](#development).

## Why does this exist?

First of all, I love AniList. I have used it for over 5 years without any real issues, and both the app and the API are great. LOB would not exist without them.

There were just a few small things I wanted to work differently, so I built small tools to show the data the way I wanted. After a while I had a pile of browser extensions and apps, and it made more sense to build one app that does it all.

My biggest nitpick was my own media list. AniList loads a long list slowly, which is fine once. But it did not cache the result, and I open my list many times a day. Added together, I waited over a minute every day. LOB shows the saved list right away and updates it in the background.

## Why should I use it?

You don't have to! If you have no problems with AniList, just use AniList. LOB is built around my own workflow, so it might not fit yours.

These are the parts I care about the most:

- **Mobile:** The interface is made to feel native on a phone. You can swipe between tabs and install LOB as an app.
- **Shortcuts:** I can jump between sequels and prequels without the mouse. I use Neovim, by the way. [The list of shortcuts is below](#keyboard-shortcuts).
- **Sequels and prequels:** One page shows what I still have to watch, based on my list. Adaptations and source material have their own pages.
- **Compare:** I like to stalk my friends' stats a lot, so I can compare our lists and scores.
- **AniList and MAL together:** Both scores are on the same page, and you can switch between the two sites.
- **Themes:** You can play anime openings and endings in the app.

### Keyboard shortcuts

| Where | Keys | What it does |
|---|---|---|
| Media page | `L` or `Ctrl` + `→` | Open the sequel |
| Media page | `H` or `Ctrl` + `←` | Open the prequel |
| Media page | `J` or `Ctrl` + `↓` | Open the adaptation or alternative version |
| Media page | `K` or `Ctrl` + `↑` | Open the source or parent |
| User profile | `Ctrl` + `←` / `→` | Switch tabs |
| Seasonal search | `Ctrl` + `←` / `→` | Switch seasons |

## No ads, no tracking, no server

LOB has no ads or tracking, and it never will. It is a static site: one HTML file, one main JS file and a few small workers for the heavy lists. Your browser talks directly to the APIs, and the cache stays in your browser.

I have no plans to add a server or to compete with AniList. This is just a tool for me, and possibly a couple of my friends. If you found your way here anyway, welcome!

## Development

LOB uses [SolidJS](https://www.solidjs.com), [Vite](https://vite.dev) and [pnpm](https://pnpm.io). I basically hate third-party libraries, so the app only has three: Solid itself, its router and one small Solid helper package. Everything else that runs in the browser is my own code. Even the markdown parser!

```bash
pnpm i              # install
pnpm run dev        # dev server on http://localhost:5173
pnpm run build      # production build into dist/
pnpm run preview    # serve the production build locally
```

[AGENTS.md](AGENTS.md) has the full details, for humans too. These are the main points.

### Localhost always uses the cache

On localhost, a response that is in the cache is never fetched again. Without this, live reload would hit the API rate limits quickly. If you need fresh data, clear the cache in the LOB settings.

To get the production behavior, invert the localhost check in [`src/constants/modes.js`](src/constants/modes.js).

The only other special thing about "dev mode" is the debug buttons on some pages, mostly the ones with infinite scroll. These pages don't load more from the API until you click the button (`debug: true` or `Page fetches: off`). If a list looks stuck on localhost, this is why.

### Scoped CSS

I built my own Vue-inspired library for scoped CSS. Every component has its own CSS file, so you don't have to worry about class names or styles that leak into other components:

```
MediaCard.scoped.jsx    # the component
MediaCard.scoped.css    # styles that only reach the elements in that file
```

It works perfectly for me, but I made it for my own use, so it might be a bit hard to understand at first. Once you get it, it's great. You can read more in the [solidjs-scoped-styling](https://github.com/kassu11/solidjs-scoped-styling) repo, and [AGENTS.md](AGENTS.md#scoped-styling-custom-vite-plugins-in-vite-plugins) has the rules that LOB follows.

### Alt + D

This is my favorite shortcut, and I use it all the time. It opens the current page in a new tab, but in the other environment:

- On the live site, it opens localhost.
- On localhost, it opens the live site.
- If a second dev server runs on port 5174, port 5173 opens that one instead. This is handy for a second account, or to compare two versions of the code.

AniList sign-in only works on ports 5173 and 5174, so don't use other ports.

### The 404 hack

GitHub Pages does not know the routes of a single-page app, so a direct link to a page gives a 404. [`public/404.html`](public/404.html) catches it, redirects to `index.html` and puts the original URL back. The trick comes from [spa-github-pages](https://github.com/rafgraph/spa-github-pages).

A hash router would make this unnecessary, but I like the look of real URLs.

## Deployment

The deployment pipeline is my favorite part of this whole project. One command builds the code on my machine and publishes it to GitHub Pages. There is no CI to wait for, and every branch can have its own live preview next to the main site.

| Command | What it does |
|---|---|
| `pnpm run deploy` | Deploy the current branch |
| `pnpm run deploy <name>` | Deploy with a custom name |
| `pnpm run deploy <name> --clean` | Deploy, and remove all other previews |
| `pnpm run deploy:remove <name>` | Remove one preview |
| `pnpm run deploy:clean` | Remove all previews and keep only main |

Keep the `run` in there, because `pnpm deploy` is a different, built-in pnpm command.

> [!WARNING]
> A deployment includes your uncommitted changes. This is great for a quick test on a phone, but look at `git status` before you deploy `main`.

### Previews

The name `main` goes to the root of the site. Every other name becomes a preview in `branches/<name>/`. There are two ways to open one:

- Add `?dev-branch=<name>` to any URL of the live site. The deploy script prints this link when it is done.
- Turn on **Dev branches** in the settings, then pick the preview from the footer.

The browser remembers the preview, so normal links keep working in it. To go back, press **Back to Production** in the bottom corner, or pick `main` in the footer.

### How it works

[`scripts/deploy.js`](scripts/deploy.js) keeps the `gh-pages` branch in a separate git worktree next to this repo (`../<repo>-gh-pages`). It creates the worktree on the first run. After the build, it copies the files there, updates the list of previews, commits and pushes. Your own checkout stays on its branch.

Don't edit anything in that worktree. The script resets it on every run.

### Deploy your own copy

Some values point to my site, so change these first:

- **AniList client id:** Create your own in the [AniList developer settings](https://anilist.co/settings/developer), then add it and your hostname to `anilistClientId()` in `src/utils/urlUtils.js`.
- **Repo name:** Change `__BASE__` in `vite.config.js`, and `id` and `start_url` in `public/manifest.json`.
- **Site address:** Change `SITE_URL` in `scripts/deploy.js`, then search `src` for `kassu11` to find the other places. Alt + D and the footer links use it, for example.

You also need a `gh-pages` branch on GitHub, because the script expects it to exist. Set it as the source in the GitHub Pages settings of your repo.

## Credits

The data comes from [AniList](https://anilist.co), [MyAnimeList](https://myanimelist.net) (through [Tenrai](https://api.tenrai.org), and [Jikan](https://jikan.moe) before that) and [AnimeThemes](https://animethemes.moe). LOB is not affiliated with any of them.

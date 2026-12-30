# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex and others) when working with code in this repository.

## Project

A SolidJS single-page app that combines the AniList (GraphQL) and MyAnimeList (via the Jikan REST API) APIs into one site. Plain JavaScript/JSX, no TypeScript sources. Package manager is pnpm.

## Commands

```bash
pnpm i                              # install
pnpm run dev                        # dev server on http://localhost:5173, opens a browser (runs ESLint through vite-plugin-checker)
pnpm run build                      # production build into dist/
npx eslint "./src/**/*.{js,jsx}" "./src/**/*.scoped.css"   # lint (same command the dev checker uses)
```

There is no test suite. Verify changes with lint and `pnpm run build`. Lint errors fail the dev overlay; `local/scoped-component-class` is only a warning, but fix those too.

## Git and deployment

- Never commit, push or create PRs. The user reviews the diff, tests and commits themselves.
- Never run the deploy scripts (`pnpm run deploy*`, `scripts/deploy.js`) unless explicitly asked. They publish to the `gh-pages` branch and hard-reset its worktree.

## Ports and authentication

AniList OAuth client ids are chosen by host in `anilistClientId()` (`src/utils/urlUtils.js`): GitHub Pages, port 5173 (`__PORT__`) and port 5174 (`__DEBUG_PORT__`, a second dev instance used to sign in as another user). Sign-in won't work on any other port. `__PORT__`, `__DEBUG_PORT__`, `__BASE__`, `__BRANCH__` and `__DEPLOYMENT__` are injected by `vite.config.js` `define`.

## Architecture

### Layered imports (enforced by ESLint `import-x/no-restricted-paths`)

`app -> pages -> components -> state/hooks/api -> utils/constants`

Lower layers can't import from higher ones (`state`, `hooks` and `api` are peers and may import each other). A page under `src/pages/<Page>` can't import from another page. Code shared between pages belongs in `components`, `hooks` or `utils`. Use the `@/` alias for `src/`.

Always import everything explicitly. `unplugin-auto-import` is configured only for the user's editor convenience; ESLint `no-undef` fails on names that aren't imported.

Routes are all declared in `src/index.jsx`. `src/app/App.scoped.jsx` is the router root layout (nav, footer, notifications, loading bar).

### Scoped styling (custom Vite plugins in `vite-plugins/`)

This is the main thing to understand before touching UI code:
- A `Foo.scoped.jsx` file gets a short attribute that is unique to the file (`_5k`) added to **every native element** in it. The matching `Foo.scoped.css` has every selector scoped to that attribute. Styles in a scoped CSS file therefore only reach elements written in its own JSX file.
- Components that have any CSS use `Foo.scoped.jsx` + `Foo.scoped.css`, imported explicitly (`import "./Foo.scoped.css";`). A plain `.jsx` file is only for components without any styling.
- Each component should own all of its CSS. Variants and new features go behind a prop or a class (flag) that is styled inside the component's own scoped CSS, not styled from the parent.
- Passing the scope to a child with the `scoped` prop (`<MediaCard scoped class="card" />`, which lets the parent's CSS reach the child's root) exists and is used, but avoid it in new code unless there's a good reason. When it is used, the child must spread props onto its root element, and the ESLint rule `local/scoped-component-class` (`eslint-rules/`) requires the call site to give it a class (any name) for the parent's CSS to target. The child's root doesn't need a class of its own. Icons from `src/assets/icons.jsx` are exempt.
- The component's root element is marked with `data-scope-root` in the JSX and selected with `[data-scope-root]` in its CSS. Both are renamed per file (`_5k_`), so a parent's CSS can't reach the marker. The root's class is only a label that the parent can replace: `classList={{ "favourite-toggle": !local.class, [local.class]: !!local.class }}`. The component's own CSS never selects its default class.
- CSS custom properties named `--scoped...` are renamed per file, so they act as file-local variables.
- The ids are numbers from a counter in the plugin. They change between builds and dev server starts, so never write them in the source.
- The only global utility classes are `.visually-hidden` (text that only screen readers read) and `.line-clamp` (set the line count with `--line-clamp`, default 3). Define every other class, including state classes like `.hidden`, in the component's scoped CSS. For a row of items with bullets between them, use `BulletList` (`src/components/ui/BulletList.scoped.jsx`).
- The scoping plugin comes from another repository and is tested there. Don't modify it unless asked.

CSS cascade layers are declared in `src/index.css`: `reset, base, utility, component, layout`. `src/index.css` holds only the reset, the design tokens, the base element styles, the `[data-status]` color mapping and the two utility classes. Don't add other classes to it. Scoped files usually wrap their rules in `@layer layout` or `@layer component`. Design tokens (colors, `--fs-*` font sizes, etc.) live in `src/index.css` `:root`. CSS uses native nesting; nest media/container queries inside the selector they affect.

### Page grid

The page, navigation and footer share `--page-columns` from `src/index.css`. The `body` column is centered between two `--page-gutter` tracks. The `full` span includes both gutters.
- Direct children of `#page-content` default to `grid-column: body` in the base layer. Inside subgrids, explicitly place children in `body` or `full`.
- A full-width wrapper that passes the page grid to its children uses `grid-column: full; display: grid; grid-template-columns: subgrid`. Use `row-gap` to preserve the column spacing.
- Pages with extra columns keep the same gutter tracks and named lines (see `src/pages/Media/Anilist/MediaAnilistIndex.scoped.css`).
- Scrollers that always span the page use `var(--page-gutter)` for inline padding. For responsive reels, `--bleed-padding` defaults to `0px`. Set it to `var(--page-padding)` where the layout switches to full width below the page width cap.
- Use `PageMessage` (`src/components/PageMessage.scoped.jsx`) for plain text in the page grid, such as `ErrorBoundary` fallbacks.
- Don't use negative margins, `100vw` or unscoped selectors for page width or bleed.

### Data fetching (`src/api`)

- GraphQL queries are `.graphql` files in `src/api/queries/`, re-exported from `src/api/queries.js` and used as `queries.<name>` (via `import { queries } from "@/api/api"`). A Vite plugin minifies them, sorting fields, at load time. New queries need to be added to `queries.js`.
- A "fetcher" is an `[url, params]` array with a `cacheKey` built from the url and params (`createFetcher`, `createAnilistFetcher`, `createJsonGetFetcher` in `fetcherUtils.js`). Token values are replaced by user ids in AniList cache keys.
- `sendFetcher` / `sendAnilistFetcher` never return data. They pass it to `settings.setValue`, possibly twice:
  1. Cached data from IndexedDB (`settings.cache.get`) is passed to `setValue` right away.
  2. `settings.active` decides whether to fetch. If it does, the response is passed to `setValue` again with `cache: false` and written to the cache.
  
  They also handle per-host rate limits (`fetchRateLimits.js`), request deduplication, the global loading bar and error notifications.
- Caching: in production, cached entries are refetched once per session. On localhost (`modes.debug`) a cached entry is used without refetching, so live reloading doesn't get AniList to rate limit the app. Because the query and variables are part of the cache key, changing a query creates a new entry. Pass `cache: null` for requests that shouldn't be cached (mutations etc.).
- `tabTime` (`src/state/globalState.js`, sessionStorage key `LOB-session-time`) resets on every page reload. The inline scripts in `index.html` and `public/404.html` remove the key and set `LOB-reloaded` when the navigation type is `reload`. Search the HTML files too, not only `src`, before you decide how sessionStorage behaves on reload.
- Session edits of the viewer's list entries are in `globalEdits.media[mediaId]` as `{ data, modified }`, like a fetcher response. `data` is `null` for a deleted entry. Lists read them with `mediaEditNewerThan(mediaId, res.modified)`, which skips edits from before the last reload that are older than the response. `MediaCard` and `MediaRowCard` do the same check, so give them the response time of their media in the `modified` prop (not needed with `ignoreGlobalEdits` or without `media`).
- Cached entries are also copied to sessionStorage by default, only so small responses open instantly. Its quota is small, and when it fills up the whole sessionStorage is cleared. Pass `sessionCache: false` (as a `sendFetcher` setting, or in the options of `getFetcherValueFromStorage` / `setFetcherValueToStorage`) for anything large or growing: full media lists, pageless caches that collect several pages, etc.
- Mutations and other one-off requests use `fetcherToFetch(fetcher)`, which returns the response directly and skips the cache.
- Standard pattern in components (see `src/pages/Activity/ActivityIndex.scoped.jsx`):

  ```jsx
  const [data, setData] = createSignal(undefined, { equals: false });
  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    fetcher = createAnilistFetcher(queries.anilistActivityById, { id: params.id }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist activity",
      onFetch: () => controller.disable(),
      setValue: (res, { fetcher: f }) => {
        // Ignore responses from fetchers that have since been replaced
        if (f.cacheKey === fetcher.cacheKey) setData(res.data.data.Activity);
      },
    });
  });
  ```
- `apiTranslations.js` maps between internal search params and AniList/MAL params.

### State

`src/state` holds global signals (`globalState.js`: auth tokens via `token2`, `authUserData`, loading count), app notifications (`notifications.js`), and context providers (authentication, responsive, etc.) wired up in `src/index.jsx`.

### Scroll position

The browser restores the scroll position on back and forward navigation and on reload. The app only makes sure that the page is high enough for it (`src/state/pageHeight.js`):
- The height of a page is saved to its history entry when the page is left. Back and forward navigation and reloads give the page that height as its min-height, and remove it when the content of the page has loaded. Pages opened from links don't get a kept height.
- The height is in the Navigation API state (`navigation.currentEntry.getState()`), not in `history.state`, because the router compares `history.state` when a link is clicked.
- Every page, and every component that loads the main content of a page, calls `createPageLoading(() => boolean)`. It returns true until the first data (cached or fetched) is shown, and has to turn false also when the request fails. Usually `createPageLoading(() => xLoading() && !xData())`.
- Don't save list lengths or scroll positions, don't save page heights anywhere else, and don't render placeholders to keep the page height.
- Never scroll when a page mounts. Scroll only from a click or an input. Links that open a tab of a profile or media page use `noScroll` with `onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}` (`src/hooks/createSubNavigationScroll.js`), which scrolls after the navigation. Scrolling before it would change the position that the browser saves for the page that is left.
- Virtual lists whose items have different heights keep the measured heights in `getListHeights` (`src/state/listHeights.js`), so the same item is at the restored position.

### Quick switch

Pages that switch between sibling pages with a horizontal touch swipe (and optionally Ctrl + ArrowLeft / ArrowRight) use `createQuickSwitch` (`src/hooks/createQuickSwitch.js`). The page gives the elements that slide and a `target(direction)` that returns a function to open the page, then puts the returned touch handlers on its root element. Examples: the user profile tabs (`src/pages/User/UserIndex.scoped.jsx`), the media page tabs and sequels (`src/pages/Media/Anilist/MediaAnilistIndex.scoped.jsx`) and the seasonal search (`src/pages/Search/SearchIndex.scoped.jsx`).

### Workers

Heavy list processing (user media lists, compare, relations) runs in web workers in `src/workers/`, imported with Vite's `?worker` suffix.

### Offline support

- `src/workers/service-worker.js` is built into `sw.js` by `vite-plugins/service-worker.js`, which adds the list of files, the `index.html` and a version hash of the build to it. Production builds register it (`src/app/registerServiceWorker.js`), the dev server doesn't. Test it with `pnpm run build` and `pnpm run preview`.
- Every new build is downloaded to its own cache in the background. Page loads use the newest `index.html` from the network, and the cached build when the network fails or is too slow. The previous build is kept for tabs that are still open.
- Previews under `branches/<name>/` register their own service worker with their own cache. The one of the main site doesn't handle their urls.
- Files in the root of `public/` are cached for offline use. Folders in it are not. `public/screenshots/` has the images that `manifest.json` gives to the install dialog of the browser.
- The service worker doesn't cache API responses or images. When `navigator.onLine` is false, `sendFetcher` uses the IndexedDB cache without refetching, and requests without cached data fail right away with `Response.error()`.

## Style

2-space indentation (`.editorconfig`), double quotes, semicolons.

### Components

- Components get data and flags, and enable their features from those. Don't pass components, JSX or render callbacks as props (`footer={...}`, `cardFooter={(media) => ...}`) to inject content into another component.
- A wrapper component is a clear wrapper: it either always takes `children` (a child component or an icon) or never does.
- If a feature can't be expressed with data and flags, the component is built wrong. Split it into smaller components instead of adding injection points.
- General components don't read route or search params (`useParams`, `params.sub`) to decide how they behave. Pass whatever changes the behavior as an explicit prop: the media type as `type`, page-specific features behind a flag (e.g. `studioFilters`). The call site then shows what the component does, and the component works outside the page it was written for.
- Never use the native `title` attribute for hover text. Use the `Tooltip` component (`src/components/Tooltip.scoped.jsx`) as a child of the element it describes: `<button aria-label="Delete">...<Tooltip placements={["bottom", "top"]}>Delete</Tooltip></button>`. It attaches to its parent element, so it doesn't need a wrapper. Icon-only buttons still need an `aria-label`. (A `title` *prop* on a component, such as a section heading, is fine.)

### Code

- Don't write comments in most cases. Structure the code and use descriptive variable and function names so it reads without them. Keep comments for truly weird behavior or code that can't be made clear otherwise.
- Keep data handling direct. Avoid chains of `map`/`filter`/spread/destructuring that reshape or reparse the same data several times. Shape data once, where it's fetched or where it's used.
- Loop a list once. When several values come from the same list (filtered ids, counts per role, status counts), keep them in signals and fill all of them from one effect that loops the list once. Don't write a memo per value that loops the same list again, and don't derive one filtered copy of the list for other memos to loop.
- Never read a memo inside `onCleanup`, including accessors that read one (e.g. `parsedSearchParams()` or helpers like `groupBy()`). Cleanups run while the owner is being disposed, often during a route transition where the memo is already stale. Reading a stale memo makes Solid flush the update queue synchronously, which can clean the same owner again in the middle of its cleanup loop and crash in Solid's `cleanNode` (`Cannot read properties of null`). If a cleanup needs a reactive value, store it in a plain variable with `createRenderEffect(() => latestValue = value())` and read that variable. Plain signals and store properties are safe to read, and writing signals is safe.
- Don't pass custom `equals` functions to signals or memos. Do the check in the setter instead: `setIds(current => sameValues(current, ids) ? current : ids)`.
- Let code repeat a few times before abstracting it. Premature abstractions grow to do far more than any one caller needs. Don't create a utility function or file for logic used in only one or two places.
- Don't write hooks that take one input and return a bag of derived values (`const { a, b, c, d, e } = createSomething(x)`). Write the memos where they're used, so each one is readable on its own.
- Don't add new fetch helpers or settings on top of `sendFetcher`/`sendAnilistFetcher`. Use the existing fetch pattern directly.
- Follow the naming already used in the codebase. Fetch state signals are named `[xData, setXData]` and `[xLoading, setXLoading]` (e.g. `setStaffData`, `setMediaIdLoading`).

### CSS

- Nest selectors to mirror the DOM structure of the component's JSX, as deep as the markup goes, so the CSS reads like the markup. Scoping keeps selectors local, so specificity is almost never a concern; don't flatten rules or invent BEM-style class names to manage it.
- Write every media/container query nested directly under the selector it affects, even if that repeats the same breakpoint (e.g. several `@media (width < 40em)` blocks) in one file. Don't collect responsive overrides into one query block at the end of the file.
- Use range syntax for queries: `@media (width < 50em)`, `@container name (width < 42em)`.

```css
@layer component {
  .media-card {
    display: grid;
    grid-template-columns: auto 1fr;

    @media (width < 40em) {
      grid-template-columns: 1fr;
    }

    .cover {
      width: 8rem;

      @media (width < 40em) {
        width: 100%;
      }
    }

    .details {
      padding: 8px;

      h3 {
        font-size: var(--fs-500);
      }
    }
  }
}
```

import { Button } from "@/components/ui/Button.scoped.jsx";
import "./App.scoped.css"
import { InstallPWAInfoPanel } from "@/components/InstallPWAInfoPanel.scoped.jsx";
import { ThemePlayer } from "@/components/ThemePlayer.scoped.jsx";
import { EditMediaEntriesProvider } from "@/components/media/EditMediaEntriesContext.scoped.jsx";
import { createEffect, Show } from "solid-js";
import { useBeforeLeave, useIsRouting, useLocation, useNavigate, useParams } from "@solidjs/router";
import { localizations } from "@/constants/constants";
import { MainNavigation } from "./MainNavigation.scoped.jsx";
import { MainFooter } from "./MainFooter.scoped.jsx";
import { MainLoadingBar } from "./MainLoadingBar.scoped";
import { ApplicationNotifications } from "./ApplicationNotifications.scoped";
import { createParsedSearchParams } from "@/components/search/parsedSearchParams";
import { ParsedSearchParamsContext } from "@/state/providers";
import { historyNavigation, setHistoryNavigation, setOnReloadedView, settingsShowDevBranch } from "@/state/globalState";
import { releasePageHeight, savePageHeight } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils";

const portIsOpen = port => fetch("http://localhost:" + port, { signal: AbortSignal.timeout(100) }).then(() => true).catch(() => false);

function App(props) {
  const params = useParams();
  const parsedSearchParams = createParsedSearchParams({ type: () => params.type, defaultSort: "popularity_desc" });
  const controller = createCleanUpAbortController();
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const isRouting = useIsRouting();

  // Links only get their active class when the url has no trailing slash, so it is removed from every url
  createEffect(() => {
    const path = routerLocation.pathname.slice(__BASE__.length);
    const trimmedPath = path.replace(/\/+$/, "");
    if (trimmedPath && trimmedPath !== path) {
      navigate(trimmedPath + routerLocation.search + routerLocation.hash, { replace: true, scroll: false, state: routerLocation.state });
    }
  });

  createEffect(() => {
    controller.abortAndRenew();
    window.addEventListener("keydown", debugKeymaps, { signal: controller.signal });
  });

  // A link can be clicked while the height of a restored page is still kept. The opened page doesn't get that height
  createEffect(() => {
    if (!isRouting() && !historyNavigation()) releasePageHeight();
  });

  useBeforeLeave(e => {
    // The router gives back and forward navigation as a history delta in place of a url
    setHistoryNavigation(typeof e.to === "number");
    if (!historyNavigation()) savePageHeight();
    // Leaving the reloaded page ends the reload. Redirects like "/" -> "/anime" still count as the reloaded page,
    // but filter changes also use replace, so a replace counts as leaving when the search params change
    if (!e.options?.replace || new URL(e.to, location.href).search !== location.search) setOnReloadedView(false);
  });

  return (
    <ParsedSearchParamsContext.Provider value={parsedSearchParams}>
      <EditMediaEntriesProvider>
        <MainLoadingBar />
        <MainNavigation />
        <ApplicationNotifications />
        <InstallPWAInfoPanel />
        {/* Don't store this element to global variable, because hot reloading will randomly remove this */}
        <div id="hovers"></div>
        <PreviewNotice />
        <main id="page-content">
          {props.children}
        </main>
        <MainFooter />
        <ThemePlayer />
      </EditMediaEntriesProvider>
    </ParsedSearchParamsContext.Provider>
  )
}

async function debugKeymaps(e) {
  if (e.target !== document.body || e.shiftKey || e.ctrlKey) {
    return;
  }

  const { port, hostname, href, origin } = location;
  if (e.key === "d" && e.altKey) {
    e.preventDefault();

    if (hostname === "localhost") {
      // Open alternative debug port (used to sign in on alternative user or check behavior between big refactors)
      if (port != __DEBUG_PORT__ && await portIsOpen(__DEBUG_PORT__)) window.open(href.replace(origin, "http://localhost:" + __DEBUG_PORT__));
      else window.open(href.replace(origin, "https://kassu11.github.io"));
    } else window.open(href.replace(origin, "http://localhost:" + __PORT__));
  }
}

function PreviewNotice() {
  return (
    <Show when={!settingsShowDevBranch() && localStorage.getItem(localizations.LOB_DEV_BRANCH)}>{branch => (
      <div class="dev-branch">
        <p>Preview: {branch()}</p>
        <Button onClick={() => {
          localStorage.removeItem(localizations.LOB_DEV_BRANCH);
          location.reload();
        }}>Back to Production</Button>
      </div>
    )}</Show>
  );
}

export default App

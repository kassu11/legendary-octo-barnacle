import { createEffect, Match, onCleanup, Show, Switch } from "solid-js";
import { useMatch, useResolvedPath } from "@solidjs/router";
import "./MainNavigation.scoped.css";
import { queries } from "@/api/api";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { authUserData, mainNavigationHidden, mainNavigationScroll, setAuthUserData, setMainNavigationHidden, token2 } from "@/state/globalState";
import { BookOutlineIcon, HomeIcon, SearchIcon, SettingsIcon, TvOutlineIcon } from "@/assets/icons.jsx";
import { NavigationBrand } from "./navigation/NavigationBrand.scoped.jsx";
import { NavigationLink } from "./navigation/NavigationLink.scoped.jsx";
import { NavigationIconButton } from "./navigation/NavigationIconButton.scoped.jsx";
import { NotificationsLink } from "./navigation/NotificationsLink.scoped.jsx";
import { ShareButton } from "./navigation/ShareButton.scoped.jsx";
import { ProfileMenu } from "./navigation/ProfileMenu.scoped.jsx";
import { LoginButton } from "@/components/LoginButton.scoped.jsx";
import { useResponsive } from "@/state/providers";

export function MainNavigation() {
  const { isPWA } = useResponsive();
  const onBrowseMediaPage = useMatch(useResolvedPath(() => "/ani/browse/media"));
  let lastScrollY = window.scrollY;

  const onScroll = () => {
    const scrolledUp = window.scrollY < lastScrollY;
    // The browser moves the page up when the page gets shorter, for example when a search has fewer results
    const pageGotShorter = scrolledUp && window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1;
    const keep = mainNavigationScroll.keepOnNextScroll || pageGotShorter;
    mainNavigationScroll.keepOnNextScroll = false;
    setMainNavigationHidden(keep ? mainNavigationHidden() : window.scrollY > lastScrollY);
    lastScrollY = window.scrollY;
  };
  // The browser restores the scroll position after back and forward navigation, which is not a scroll by the user
  const keepOnRestoredScroll = () => mainNavigationScroll.keepOnNextScroll = true;
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("popstate", keepOnRestoredScroll);
  onCleanup(() => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("popstate", keepOnRestoredScroll);
  });

  createEffect(() => {
    const t = token2();
    if (!t) return;

    const fetcher = createAnilistFetcher(queries.currentUser, {});
    sendAnilistFetcher(fetcher, {
      name: "AniList authed user",
      setValue: (res) => {
        setAuthUserData({ data: res.data.data.Viewer })
      }
    });
  });

  return (
    <nav class="main-navigation" classList={{ hidden: mainNavigationHidden() }} aria-label="Main">
      <div class="bar">
        <NavigationBrand />

        <ul class="primary">
          <li><NavigationLink href="/" end icon={HomeIcon}>Home</NavigationLink></li>
          <li><NavigationLink href="/ani/browse/anime" icon={TvOutlineIcon}>Anime</NavigationLink></li>
          <li><NavigationLink href="/ani/browse/manga" icon={BookOutlineIcon}>Manga</NavigationLink></li>
        </ul>

        <div class="actions">
          <Show when={isPWA()}>
            <ShareButton />
          </Show>
          <NavigationIconButton href="/ani/browse/media" state={{ focusSearch: true }} replace={onBrowseMediaPage() || undefined} label="Search" icon={SearchIcon} />
          <Switch>
            <Match when={token2() && authUserData()}>{userData => (
              <>
                <NotificationsLink count={userData().data.unreadNotificationCount} />
                <ProfileMenu user={userData().data} />
              </>
            )}</Match>
            <Match when={token2()}>
              <span class="avatar-placeholder" aria-hidden="true" />
            </Match>
            <Match when={!token2()}>
              <NavigationIconButton href="/settings" label="Settings" icon={SettingsIcon} />
              <LoginButton compact />
            </Match>
          </Switch>
        </div>
      </div>
    </nav>
  );
}

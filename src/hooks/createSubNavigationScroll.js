import { useIsRouting, useLocation } from "@solidjs/router";
import { createEffect } from "solid-js";
import { setMainNavigationHidden } from "@/state/globalState";

let requestedPath;
window.addEventListener("popstate", () => requestedPath = undefined);

/**
 * Call this when a link that opens a tab of a profile or media page is clicked. The page is scrolled after the navigation,
 * because scrolling before it would change the scroll position that the browser saves for the page that is left
 * @param {string} path Path of the link, with the base path
 */
export const scrollToSubNavigationOnOpen = path => requestedPath = path;

/**
 * Scrolls to the sticky sub navigation of the page and hides the main navigation, when a clicked link asked for it
 * @param {() => HTMLElement} navigation
 * @param {() => boolean} onlyUp Keeps the scroll position when the page isn't scrolled past the sub navigation
 */
export function createSubNavigationScroll(navigation, onlyUp) {
  const isRouting = useIsRouting();
  const location = useLocation();

  createEffect(() => {
    if (isRouting() || !requestedPath || !location.pathname.startsWith(requestedPath)) return;
    requestedPath = undefined;

    const element = navigation();
    element.style.position = "static";
    const targetY = element.getBoundingClientRect().top + window.scrollY;
    element.style.position = "";
    const startY = window.scrollY;
    if (onlyUp() && startY <= targetY) return;

    window.scrollTo(0, targetY);
    if (window.scrollY === startY) setMainNavigationHidden(true);
    // The main navigation shows itself when the page scrolls up, so it is hidden after that scroll event
    else window.addEventListener("scroll", () => setMainNavigationHidden(true), { once: true });
  });
}

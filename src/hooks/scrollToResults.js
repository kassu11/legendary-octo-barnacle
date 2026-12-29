import { mainNavigationScroll } from "@/state/globalState";
import { scrollYBelowNavigation } from "@/utils/scrollUtils";

/**
 * Scrolls to the start of the results after a search or filter change. The main navigation stays visible or hidden, as it was
 * @param {HTMLElement} [element] Start of the results. Without it scrolls to the top of the page
 */
export function scrollToResults(element) {
  const startY = window.scrollY;
  window.scrollTo(0, scrollYBelowNavigation(element));
  if (window.scrollY !== startY) mainNavigationScroll.keepOnNextScroll = true;
}

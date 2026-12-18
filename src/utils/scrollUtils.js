// Scroll position that puts the element right below the sticky main navigation. Missing elements give the top of the page
// Elements with a scroll-margin-top use it in place of the main navigation height, for pages that have their own sticky navigation
export function scrollYBelowNavigation(element) {
  if (!element?.isConnected) return 0;
  const offset = parseFloat(getComputedStyle(element).scrollMarginTop) || document.querySelector(".main-navigation").offsetHeight;
  return Math.max(0, element.getBoundingClientRect().top + window.scrollY - offset);
}

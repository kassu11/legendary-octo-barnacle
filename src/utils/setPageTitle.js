let titleTimeout;

/**
 * Sets the title of the page and saves it to the browser history
 * @param {string} title
 */
export const setPageTitle = title => {
  clearTimeout(titleTimeout);
  // The router changes the url after the opened page has rendered. Without the timeout, the title goes to the history entry of the page that is left
  titleTimeout = setTimeout(() => {
    if (document.title === title) return;
    document.title = title;
    // Chrome ignores most title changes after the page load. It saves the current title when the history entry is replaced
    const navigationState = window.navigation?.currentEntry?.getState();
    history.replaceState(history.state, "");
    // Replacing the entry removes its Navigation API state, which has the page height
    if (navigationState) window.navigation.updateCurrentEntry({ state: navigationState });
  });
};

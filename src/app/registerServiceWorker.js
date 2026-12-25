export function registerServiceWorker() {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return;

  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register(import.meta.env.BASE_URL + "/sw.js");
      // The browser looks for a new build only on page loads, but an installed app can stay open for days
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && navigator.onLine) registration.update().catch(console.error);
      });
    } catch (error) {
      console.error(error);
    }
  });
}

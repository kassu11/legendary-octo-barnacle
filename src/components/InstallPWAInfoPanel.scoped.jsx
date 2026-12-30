import { CloseIcon } from "@/assets/icons.jsx";
import { createSignal, Show } from "solid-js";
import "./InstallPWAInfoPanel.scoped.css";
import { useResponsive } from "@/state/providers";

export function InstallPWAInfoPanel() {
  const { isTouch, isPWA } = useResponsive();
  const [installPrompt, setInstallPrompt] = createSignal(window.LOB_INSTALL_PROMPT);
  const [closed, setClosed] = createSignal(false);

  window.addEventListener("beforeinstallprompt", e => setInstallPrompt(e));
  window.addEventListener("appinstalled", () => setClosed(true));

  return (
    <Show when={installPrompt() && !closed() && isTouch() && !isPWA()}>
      <section data-scope-root class="install-pwa" aria-labelledby="install-pwa-title">
        <div class="card">
          <img src={import.meta.env.BASE_URL + "/icon-192.png"} alt="" width="40" height="40" />
          <div class="info">
            <h2 id="install-pwa-title">Install LOB</h2>
            <p>Full screen, with offline support</p>
          </div>
          <button class="install" onClick={() => {
            // The browser can send a new beforeinstallprompt when the user cancels, so the panel is closed with its own signal
            setClosed(true);
            installPrompt().prompt();
          }}>Install</button>
          <button class="close" aria-label="Not now" onClick={() => setClosed(true)}>
            <CloseIcon />
          </button>
        </div>
      </section>
    </Show>
  );
}

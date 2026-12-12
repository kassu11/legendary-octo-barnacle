import { Button } from "@/components/ui/Button.scoped.jsx";
import { createSignal, Show } from "solid-js";
import "./InstallPWAInfoPanel.scoped.css";
import { useResponsive } from "@/state/providers";

export function InstallPWAInfoPanel() {
  const { isTouch, isPWA } = useResponsive();
  const [visible, setVisible] = createSignal(false);
  const [error, setError] = createSignal(false);
  let deferredPrompt;

  window.addEventListener("beforeinstallprompt", (e) => {
    deferredPrompt = e;
    setVisible(true);
  });

  return (
    <Show when={visible() && isTouch() && !isPWA()}>
      <div class="install-pwa-container">
        Install as Progressive Web App to get more screen space.
        <Show when={error()}> Failed to install</Show>
        <Button onClick={async () => {
          if (deferredPrompt !== null) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') {
              deferredPrompt = null;
              return setVisible(false);
            }
          }

          setError(true);
        }}>Install</Button>
        <Button onClick={() => setVisible(false)}>Not now</Button>
      </div>
    </Show>
  );
}

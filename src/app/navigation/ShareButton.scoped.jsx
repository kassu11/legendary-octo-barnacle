import "./ShareButton.scoped.css";
import { ShareIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { addApplicationNotification } from "@/state/notifications";

export function ShareButton() {
  const sharePage = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url: location.href });
      } else {
        await navigator.clipboard.writeText(location.href);
        addApplicationNotification({ type: "success", message: "Link copied", duration: 3_000 });
      }
    } catch (error) {
      const shareWasCancelled = error.name === "AbortError";
      if (!shareWasCancelled) addApplicationNotification({ type: "error", message: "The page could not be shared", duration: 5_000 });
    }
  };

  return (
    <button type="button" class="share-button" aria-label="Share page" onClick={sharePage}>
      <ShareIcon scoped />
      <Tooltip placements={["bottom", "top"]}>Share page</Tooltip>
    </button>
  );
}

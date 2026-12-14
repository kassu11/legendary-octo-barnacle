import { createSignal, onCleanup, Show } from "solid-js";
import { YoutubeEmbed } from "@/components/YoutubeEmbed.scoped.jsx";
import { CloseIcon, YoutubeIcon } from "@/assets/icons.jsx";
import "./Trailer.scoped.css";

export function Trailer(props) {
  const [open, setOpen] = createSignal(false);
  let dialog;

  const lockPageScroll = locked => {
    document.documentElement.style.overflow = locked ? "hidden" : "";
    document.documentElement.style.scrollbarGutter = locked ? "stable" : "";
  };

  let closeHistoryEntryAdded = false;
  const closeFromHistory = () => {
    closeHistoryEntryAdded = false;
    dialog.close();
  };

  const openDialog = () => {
    dialog.showModal();
    lockPageScroll(true);
    setOpen(true);
    history.pushState(null, "");
    closeHistoryEntryAdded = true;
    window.addEventListener("popstate", closeFromHistory, { once: true });
  };

  const closed = () => {
    lockPageScroll(false);
    setOpen(false);
    window.removeEventListener("popstate", closeFromHistory);
    if (closeHistoryEntryAdded) {
      closeHistoryEntryAdded = false;
      history.back();
    }
  };

  onCleanup(() => {
    window.removeEventListener("popstate", closeFromHistory);
    if (open()) lockPageScroll(false);
  });

  return (
    <Show when={props.id && props.site === "youtube"}>
      <button type="button" class="trailer-button" aria-haspopup="dialog" onClick={openDialog}>
        <YoutubeIcon scoped class="youtube" />
        Watch trailer
      </button>
      <dialog class="trailer-dialog" aria-label="Trailer" ref={elem => dialog = elem} onClose={closed} onClick={e => e.target === dialog && dialog.close()}>
        <div class="content">
          <div class="header">
            <h2>Trailer</h2>
            <button type="button" class="close" aria-label="Close trailer" onClick={() => dialog.close()}>
              <CloseIcon />
            </button>
          </div>
          <Show when={open()}>
            <YoutubeEmbed videoId={props.id} />
          </Show>
        </div>
      </dialog>
    </Show>
  );
}

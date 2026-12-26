import { A } from "@solidjs/router";
import { createEffect, onCleanup, Show } from "solid-js";
import { CloseIcon, FullscreenIcon, PlayerMediumIcon, PlayerSmallIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { setThemePlayerSize, setThemePlayerTrack, themePlayerSize, themePlayerTrack } from "@/state/globalState";
import "./ThemePlayer.scoped.css";

export function ThemePlayer() {
  createEffect(() => {
    if (!themePlayerTrack() || themePlayerSize() !== "full") return;
    const exitFullOnEscape = event => {
      if (event.key === "Escape") setThemePlayerSize("medium");
    };
    window.addEventListener("keydown", exitFullOnEscape);
    onCleanup(() => window.removeEventListener("keydown", exitFullOnEscape));
  });

  const playNext = () => {
    const track = themePlayerTrack();
    for (let i = track.queue.findIndex(item => item.theme === track.theme) + 1; i < track.queue.length; i++) {
      const { theme, href } = track.queue[i];
      const video = theme.entries[0]?.videos.nodes[0];
      if (video) return setThemePlayerTrack({ ...track, theme, href, video });
    }
  };

  return (
    <Show when={themePlayerTrack()}>{track => (
      <section data-scope-root class="theme-player" data-size={themePlayerSize()}>
        <video src={track().video.link} controls autoplay onEnded={playNext} />
        <div class="now-playing">
          <A scoped class="song" href={track().href}>
            <span class="slug">{track().theme.slug}</span>
            <span class="title">{track().theme.song?.title.romaji || "Unknown song"}</span>
          </A>
          <div class="controls">
            <button classList={{ active: themePlayerSize() === "small" }} aria-pressed={themePlayerSize() === "small"} aria-label="Small player" onClick={() => setThemePlayerSize("small")}>
              <PlayerSmallIcon scoped class="icon" />
              <Tooltip placements={["top", "bottom"]}>Small player</Tooltip>
            </button>
            <button classList={{ active: themePlayerSize() === "medium" }} aria-pressed={themePlayerSize() === "medium"} aria-label="Medium player" onClick={() => setThemePlayerSize("medium")}>
              <PlayerMediumIcon scoped class="icon" />
              <Tooltip placements={["top", "bottom"]}>Medium player</Tooltip>
            </button>
            <button classList={{ active: themePlayerSize() === "full" }} aria-pressed={themePlayerSize() === "full"} aria-label="Full screen player" onClick={() => setThemePlayerSize("full")}>
              <FullscreenIcon scoped class="icon" />
              <Tooltip placements={["top", "bottom"]}>Full screen player</Tooltip>
            </button>
            <button aria-label="Close player" onClick={() => setThemePlayerTrack(undefined)}>
              <CloseIcon scoped class="icon" />
              <Tooltip placements={["top", "bottom"]}>Close player</Tooltip>
            </button>
          </div>
        </div>
      </section>
    )}</Show>
  );
}

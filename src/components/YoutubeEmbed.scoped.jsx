import { createSignal, Show } from "solid-js";
import "./YoutubeEmbed.scoped.css";

/**
 * YouTube video that shows only its thumbnail until it is clicked, so YouTube is not loaded before the user wants to watch.
 *
 * @param {Object} props
 * @param {string} props.videoId YouTube video id
 */
export function YoutubeEmbed(props) {
  const [playing, setPlaying] = createSignal(false);
  const [thumbnail, setThumbnail] = createSignal("maxresdefault.jpg");
  const videoId = () => encodeURIComponent(props.videoId);
  // YouTube answers a missing thumbnail with a 120px wide placeholder image
  const useLowerResolutionIfMissing = event => {
    if (event.currentTarget.naturalWidth <= 120) setThumbnail("hqdefault.jpg");
  };

  return (
    <div data-scope-root class="youtube-embed">
      <button type="button" class="thumbnail" aria-label="Play video" onClick={() => setPlaying(true)}>
        <img src={`https://i.ytimg.com/vi/${videoId()}/${thumbnail()}`} alt="" loading="lazy" onLoad={useLowerResolutionIfMissing} onError={() => setThumbnail("hqdefault.jpg")} />
        <span class="play-icon" />
      </button>
      <Show when={playing()}>
        <iframe src={`https://www.youtube.com/embed/${videoId()}?autoplay=1&playsinline=1`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen />
      </Show>
    </div>
  );
}

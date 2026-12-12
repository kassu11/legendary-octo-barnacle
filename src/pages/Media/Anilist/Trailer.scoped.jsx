import { Show } from "solid-js";
import { YoutubeEmbed } from "@/components/YoutubeEmbed.scoped.jsx";
import "./Trailer.scoped.css";

export function Trailer(props) {
  return (
    <Show when={props.id && props.site === "youtube"}>
      <section class="trailer">
        <h2>Trailer</h2>
        <div class="embed">
          <YoutubeEmbed videoId={props.id} />
        </div>
      </section>
    </Show>
  );
}

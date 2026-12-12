import { A } from "@solidjs/router";
import { Show } from "solid-js";
import { AnilistIcon, ExternalLinkIcon, MyAnimeListIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import "./MediaPageApiSwitcher.scoped.css";

export function MediaPageApiSwitcher(props) {
  return (
    <div class="api-switcher">
      <a href={"https://anilist.co/" + props.media.type.toLowerCase() + "/" + props.media.id} target="_blank" rel="noreferrer">
        <AnilistIcon scoped />
        <span>AniList</span>
        <ExternalLinkIcon scoped class="external-icon" />
        <Tooltip placements={["bottom", "top"]}>Open on anilist.co</Tooltip>
      </a>
      <Show when={props.media.idMal}>
        <A scoped href={"/mal/" + props.media.type.toLowerCase() + "/" + props.media.idMal + "/" + formatTitleToUrl(props.media.title.userPreferred)}>
          <MyAnimeListIcon scoped />
          <span>MAL view</span>
          <Tooltip placements={["bottom", "top"]}>Show this page with MyAnimeList data</Tooltip>
        </A>
      </Show>
    </div>
  );
}

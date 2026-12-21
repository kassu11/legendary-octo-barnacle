import { A } from "@solidjs/router";
import { Match, Show, Switch } from "solid-js";
import { SearchIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { StatGroupCardStats } from "@/pages/User/Stats/Groups/StatGroupCardStats.scoped.jsx";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { VoiceActorCards } from "./VoiceActorCards.scoped.jsx";
import "./VoiceActorItem.scoped.css";

// Anilist statistics have the mean score out of 100 for every score format
const MAX_SCORE = 100;

export function VoiceActorItem(props) {
  const staffUrl = () => "/ani/staff/" + props.actor.id + "/" + formatTitleToUrl(props.actor.name);
  const share = () => {
    const total = props.metric === "meanScore" ? MAX_SCORE : props.totals[props.metric];
    return props.actor[props.metric] / (total || 1) * 100;
  };

  return (
    <div class="item">
      <div class="header" style={{ "--actor-percentage": share() + "%" }}>
        <p class="ranking">#{props.actor.ranks[props.metric]}</p>
        <h3>{props.actor.name}</h3>
        <Show when={props.metric !== "meanScore"}>
          <p class="percentage">
            {share().toFixed(2)}%
            <Tooltip placements={["top", "bottom"]}>{props.metric === "count" ? "Of all watched anime" : "Of all watch time"}</Tooltip>
          </p>
        </Show>
        <A scoped class="search-button" href={staffUrl() + "?type=anime&onList=false"} aria-label={"Search " + props.actor.name + " anime not on the list"}>
          <SearchIcon scoped class="search-icon" />
          <Tooltip placements={["top", "bottom"]}>Search anime not on the list</Tooltip>
        </A>
      </div>
      <div class="details">
        <A scoped class="portrait" href={staffUrl()} aria-label={props.actor.name}>
          <img src={props.actor.image} alt="" loading="lazy" />
        </A>
        <StatGroupCardStats type="anime" group={props.actor} totalCount={props.totals.count} />
      </div>
      {/* Each view has its own cards component, so a view change starts from the first card */}
      <Switch>
        <Match when={props.view === "media"}>
          <VoiceActorCards view="media" actor={props.actor} ids={props.actor.mediaIds} previewSize={props.previewSize} cards={props.cardStore.media} fetchPreviewCards={props.fetchPreviewCards} fetchAllCards={props.fetchAllCards} />
        </Match>
        <Match when={props.view === "characters"}>
          <VoiceActorCards view="characters" actor={props.actor} ids={props.actor.characterIds} previewSize={props.previewSize} cards={props.cardStore.characters} fetchPreviewCards={props.fetchPreviewCards} fetchAllCards={props.fetchAllCards} />
        </Match>
      </Switch>
    </div>
  );
}

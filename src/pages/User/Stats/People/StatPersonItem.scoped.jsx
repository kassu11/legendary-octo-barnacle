import { A } from "@solidjs/router";
import { Match, Show, Switch } from "solid-js";
import { SearchIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { StatGroupCardStats } from "@/pages/User/Stats/Groups/StatGroupCardStats.scoped.jsx";
import { token2 } from "@/state/globalState.js";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { StatPersonCards } from "./StatPersonCards.scoped.jsx";
import "./StatPersonItem.scoped.css";

// Anilist statistics have the mean score out of 100 for every score format
const MAX_SCORE = 100;

export function StatPersonItem(props) {
  const staffUrl = () => "/ani/staff/" + props.person.id + "/" + formatTitleToUrl(props.person.name);
  const searchLabelEnd = () => props.type + (token2() ? " not on the list" : "");
  const share = () => {
    const total = props.metric === "meanScore" ? MAX_SCORE : props.totals[props.metric];
    return props.person[props.metric] / (total || 1) * 100;
  };
  const shareLabel = () => {
    if (props.metric === "count") return props.type === "anime" ? "Of all watched anime" : "Of all read manga";
    return props.type === "anime" ? "Of all watch time" : "Of all chapters read";
  };

  return (
    <div class="item">
      <div class="header" style={{ "--person-percentage": share() + "%" }}>
        <p class="ranking">#{props.person.ranks[props.metric]}</p>
        <h3>{props.person.name}</h3>
        <Show when={props.metric !== "meanScore"}>
          <p class="percentage">
            {share().toFixed(2)}%
            <Tooltip placements={["top", "bottom"]}>{shareLabel()}</Tooltip>
          </p>
        </Show>
        <A scoped class="search-button" href={staffUrl() + "?type=" + props.type + (token2() ? "&onList=false" : "")} aria-label={"Search " + props.person.name + " " + searchLabelEnd()}>
          <SearchIcon scoped class="search-icon" />
          <Tooltip placements={["top", "bottom"]}>Search {searchLabelEnd()}</Tooltip>
        </A>
      </div>
      <div class="details">
        <A scoped class="portrait" href={staffUrl()} aria-label={props.person.name}>
          <img src={props.person.image} alt="" loading="lazy" />
        </A>
        <StatGroupCardStats type={props.type} group={props.person} totalCount={props.totals.count} />
      </div>
      {/* Each view has its own cards component, so a view change starts from the first card */}
      <Switch>
        <Match when={props.view === "media"}>
          <StatPersonCards view="media" person={props.person} ids={props.person.mediaIds} previewSize={props.previewSize} cards={props.cardStore.media} fetchPreviewCards={props.fetchPreviewCards} fetchAllCards={props.fetchAllCards} />
        </Match>
        <Match when={props.view === "characters"}>
          <StatPersonCards view="characters" person={props.person} ids={props.person.characterIds} previewSize={props.previewSize} cards={props.cardStore.characters} fetchPreviewCards={props.fetchPreviewCards} fetchAllCards={props.fetchAllCards} />
        </Match>
      </Switch>
    </div>
  );
}

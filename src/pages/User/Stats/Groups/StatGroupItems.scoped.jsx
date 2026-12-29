import { A } from "@solidjs/router";
import { Show } from "solid-js";
import { ArrowRightIcon, SearchIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { statsListUrl } from "@/pages/User/Stats/statsListUrl.js";
import { token2 } from "@/state/globalState.js";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { mangaUnitLabel } from "@/utils/userStatsUtils.js";
import { StatGroupCardStats } from "./StatGroupCardStats.scoped.jsx";
import { StatGroupMediaCards } from "./StatGroupMediaCards.scoped.jsx";
import { StatGroupVirtualGrid } from "./StatGroupVirtualGrid.scoped.jsx";
import "./StatGroupItems.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

export function StatGroupItems(props) {
  const listUrl = group => statsListUrl(props.source, { [props.group]: group.name, ...(props.planned && { userStatus: "PLANNING" }) });
  const searchUrl = group => {
    if (props.group === "studio") return "/ani/studio/" + group.id + "/" + formatTitleToUrl(group.name) + (token2() ? "?onList=false" : "");
    return "/ani/search/" + props.type + (token2() ? "?onList=false&" : "?") + props.group + "=" + encodeURIComponent(group.name);
  };
  const searchLabelEnd = () => props.type + (token2() ? " not on the list" : "");
  const share = group => {
    if (props.metric === "meanScore") return group.meanScore / (props.maxScore || 1) * 100;
    return group[props.metric] / (props.totals[props.metric] || 1) * 100;
  };
  const shareLabel = () => {
    if (props.metric === "count") return "Of all " + (props.planned ? "planned" : props.type === "anime" ? "watched" : "read") + " " + props.type;
    if (props.type === "anime") return props.planned ? "Of all planned watch time" : "Of all watch time";
    const unit = mangaUnitLabel(props.mangaUnit).toLowerCase();
    return props.planned ? "Of all planned " + unit : "Of all " + unit + " read";
  };

  return (
    <StatGroupVirtualGrid each={props.groups}>{group => (
      <div class="item">
        <div class="header" style={{ "--group-percentage": share(group) + "%" }}>
          <p class="ranking">#{group.ranks[props.metric]}</p>
          <h3>{group.name}</h3>
          <Show when={props.metric !== "meanScore"}>
            <p class="percentage">
              {share(group).toFixed(2)}%
              <Tooltip placements={["top", "bottom"]}>{shareLabel()}</Tooltip>
            </p>
          </Show>
          <A scoped class="search-button" href={searchUrl(group)} aria-label={"Search " + group.name + " " + searchLabelEnd()}>
            <SearchIcon scoped class="search-icon" />
            <Tooltip placements={["top", "bottom"]}>Search {searchLabelEnd()}</Tooltip>
          </A>
          <A scoped class="header-button" noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)} href={listUrl(group)} aria-label="View list">
            <span class="label">View list</span>
            <ArrowRightIcon scoped class="icon" />
          </A>
        </div>
        <div class="stats">
          <StatGroupCardStats type={props.type} mangaUnit={props.mangaUnit} group={group} totalCount={props.totals.count} planned={props.planned} />
        </div>
        <StatGroupMediaCards type={props.type} media={group.media} modified={props.modified} />
      </div>
    )}</StatGroupVirtualGrid>
  );
}

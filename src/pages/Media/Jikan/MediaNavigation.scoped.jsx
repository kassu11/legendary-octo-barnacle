import { A } from "@solidjs/router";
import { For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { BriefcaseIcon, GitBranchOutlineIcon, InfoOutlineIcon, MusicIcon, SparklesIcon, TvOutlineIcon, UserHeartIcon, UsersIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import { malMediaUrl } from "@/utils/malUtils.js";
import { goBackToOverview, MEDIA_OVERVIEW_PATH } from "@/utils/navigationHistory.js";
import "./MediaNavigation.scoped.css";

/**
 * Tabs of the media page. Narrow screens show only the tab icons.
 * @param {Object} props
 * @param {Object} props.media Media made with malMediaToAnilist
 * @param {string} [props.sub] Selected sub page, overview when empty
 * @param {boolean} [props.relations] Shows the relations tab
 * @param {boolean} [props.episodes] Shows the episodes tab
 * @param {boolean} [props.themes] Shows the themes tab
 * @param {boolean} [props.friends] Shows the friends tab
 */
export function MediaNavigationJikan(props) {
  const iconTooltips = useMediaQuery("(width < 50em) and (hover: hover)");

  const tabs = () => [
    { sub: undefined, label: "Overview", icon: InfoOutlineIcon, shown: true },
    { sub: "relations", label: "Relations", icon: GitBranchOutlineIcon, shown: props.relations },
    { sub: "characters", label: "Characters", icon: UsersIcon, shown: true },
    { sub: "staff", label: "Staff", icon: BriefcaseIcon, shown: true },
    { sub: "friends", label: "Friends", icon: UserHeartIcon, shown: props.friends },
    { sub: "episodes", label: "Episodes", icon: TvOutlineIcon, shown: props.episodes },
    { sub: "themes", label: "Themes", icon: MusicIcon, shown: props.themes },
    { sub: "recommendations", label: "Recommendations", icon: SparklesIcon, shown: true },
  ];

  return (
    <nav class="media-navigation" aria-label="Media">
      <ul>
        <For each={tabs()}>{tab => (
          <Show when={tab.shown}>
            <li>
              <A
                scoped
                class="navigation-link"
                classList={{ selected: props.sub === tab.sub }}
                noScroll
                replace={props.sub ? true : undefined}
                onClick={e => {
                  scrollToSubNavigationOnOpen(e.currentTarget.pathname);
                  if (props.sub && !tab.sub) goBackToOverview(e, MEDIA_OVERVIEW_PATH);
                }}
                href={malMediaUrl(props.media) + (tab.sub ? "/" + tab.sub : "")}
              >
                <Dynamic scoped component={tab.icon} class="icon" />
                <span class="label">{tab.label}</span>
                <Show when={iconTooltips()}>
                  <Tooltip placements={["bottom", "top"]}>{tab.label}</Tooltip>
                </Show>
              </A>
            </li>
          </Show>
        )}</For>
      </ul>
    </nav>
  );
}

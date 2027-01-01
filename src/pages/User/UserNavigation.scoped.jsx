import { A, useMatch, useResolvedPath } from "@solidjs/router";
import { For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { BookOutlineIcon, ChartIcon, GitBranchOutlineIcon, HeartOutlineIcon, InfoOutlineIcon, SproutIcon, TvOutlineIcon, UsersIcon, WandIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import { userStatsType } from "@/state/globalState.js";
import { goBackToOverview, USER_OVERVIEW_PATH } from "@/utils/navigationHistory.js";
import "./UserNavigation.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

/**
 * Tabs of the user profile page. Narrow screens show only the tab icons.
 * @param {Object} props
 * @param {string} props.userName
 */
export function UserNavigation(props) {
  const iconTooltips = useMediaQuery("(width < 50em) and (hover: hover)");
  const userUrl = () => "/user/" + props.userName;
  const overviewMatch = useMatch(useResolvedPath(userUrl));
  const statsMatch = useMatch(useResolvedPath(() => userUrl() + "/:type/stats/*"));
  const sequelsMatch = useMatch(useResolvedPath(() => userUrl() + "/:type/sequels"));
  const adaptationsMatch = useMatch(useResolvedPath(() => userUrl() + "/:type/adaptations"));
  const sourcesMatch = useMatch(useResolvedPath(() => userUrl() + "/:type/sources"));

  const tabs = () => [
    { href: userUrl(), label: "Overview", icon: InfoOutlineIcon, end: true },
    { href: userUrl() + "/anime/list", label: "Anime list", icon: TvOutlineIcon },
    { href: userUrl() + "/manga/list", label: "Manga list", icon: BookOutlineIcon },
    { href: userUrl() + "/anime/sequels", label: "Sequels", icon: GitBranchOutlineIcon, selected: () => !!sequelsMatch() },
    { href: userUrl() + "/manga/adaptations", label: "Adaptations", icon: WandIcon, selected: () => !!adaptationsMatch() },
    { href: userUrl() + "/anime/sources", label: "Sources", icon: SproutIcon, selected: () => !!sourcesMatch() },
    { href: userUrl() + "/favourites", label: "Favourites", icon: HeartOutlineIcon },
    { href: userUrl() + "/" + userStatsType() + "/stats", label: "Stats", icon: ChartIcon, selected: () => !!statsMatch() },
    { href: userUrl() + "/socials", label: "Socials", icon: UsersIcon },
  ];

  return (
    <nav class="user-navigation" aria-label="User">
      <ul>
        <For each={tabs()}>{tab => (
          <li>
            <A
              scoped
              class="navigation-link"
              classList={{ selected: tab.selected?.() }}
              end={tab.end}
              noScroll
              replace={overviewMatch() ? undefined : true}
              onClick={e => {
                scrollToSubNavigationOnOpen(e.currentTarget.pathname);
                if (tab.end && !overviewMatch()) goBackToOverview(e, USER_OVERVIEW_PATH);
              }}
              href={tab.href}
            >
              <Dynamic scoped component={tab.icon} class="icon" />
              <span class="label">{tab.label}</span>
              <Show when={iconTooltips()}>
                <Tooltip placements={["bottom", "top"]}>{tab.label}</Tooltip>
              </Show>
            </A>
          </li>
        )}</For>
      </ul>
    </nav>
  );
}

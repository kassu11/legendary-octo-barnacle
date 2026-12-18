import { A, useMatch, useResolvedPath } from "@solidjs/router";
import { For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { BookOutlineIcon, ChartIcon, GitBranchOutlineIcon, HeartOutlineIcon, InfoOutlineIcon, TvOutlineIcon, UsersIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import "./UserNavigation.scoped.css";

/**
 * Tabs of the user profile page. Narrow screens show only the tab icons.
 * @param {Object} props
 * @param {string} props.userName
 */
export function UserNavigation(props) {
  const iconTooltips = useMediaQuery("(width < 50em) and (hover: hover)");
  const userUrl = () => "/user/" + props.userName;
  const statsMatch = useMatch(useResolvedPath(() => userUrl() + "/:type/stats/*"));

  const tabs = () => [
    { href: userUrl(), label: "Overview", icon: InfoOutlineIcon, end: true },
    { href: userUrl() + "/anime/list", label: "Anime list", icon: TvOutlineIcon },
    { href: userUrl() + "/manga/list", label: "Manga list", icon: BookOutlineIcon },
    { href: userUrl() + "/anime/sequels", label: "Sequels", icon: GitBranchOutlineIcon },
    { href: userUrl() + "/favourites", label: "Favourites", icon: HeartOutlineIcon },
    { href: userUrl() + "/anime/stats", label: "Stats", icon: ChartIcon, selected: () => !!statsMatch() },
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

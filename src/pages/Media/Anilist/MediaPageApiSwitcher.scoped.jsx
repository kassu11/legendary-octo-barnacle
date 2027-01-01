import { A, useNavigate } from "@solidjs/router";
import { Match, Show, Switch } from "solid-js";
import { AnilistIcon, ExternalLinkIcon, MyAnimeListIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { MEDIA_OVERVIEW_PATH, replaceFromOverview } from "@/utils/navigationHistory.js";
import "./MediaPageApiSwitcher.scoped.css";

/**
 * Switch between the AniList and MyAnimeList pages of a media, with a link to the site of the selected one
 * @param {Object} props
 * @param {"anilist"|"mal"} props.selected
 * @param {string} [props.anilistHref] Undefined when AniList doesn't have the media
 * @param {string} [props.malHref] Undefined when MyAnimeList doesn't have the media
 * @param {string} props.externalHref Page of the media on the site of the selected view
 * @param {boolean} [props.loading] The other page isn't known yet
 * @param {() => void} [props.onSwitch] Called before the other page opens
 */
export function MediaPageApiSwitcher(props) {
  return (
    <div class="api-switcher">
      <nav aria-label="Data source">
        <ApiView site="AniList" selected={props.selected === "anilist"} href={props.anilistHref} loading={props.loading} onSwitch={props.onSwitch} />
        <ApiView site="MyAnimeList" selected={props.selected === "mal"} href={props.malHref} loading={props.loading} onSwitch={props.onSwitch} />
      </nav>
      <a class="external" href={props.externalHref} target="_blank" rel="noreferrer" aria-label={`Open on ${props.selected === "mal" ? "MyAnimeList" : "AniList"}`}>
        <ExternalLinkIcon scoped />
        <Tooltip placements={["bottom", "top"]}>Open on {props.selected === "mal" ? "myanimelist.net" : "anilist.co"}</Tooltip>
      </a>
    </div>
  );
}

function ApiView(props) {
  const navigate = useNavigate();

  const handleClick = e => {
    props.onSwitch?.();
    const href = props.href;
    replaceFromOverview(e, MEDIA_OVERVIEW_PATH, () => navigate(href, { replace: true }));
  };

  return (
    <Switch fallback={
      <span class="view unavailable">
        <ApiLogo site={props.site} />
        <Show when={!props.loading}>
          <Tooltip placements={["bottom", "top"]}>Not found on {props.site}</Tooltip>
        </Show>
      </span>
    }>
      <Match when={props.selected}>
        <span class="view selected" aria-current="page">
          <ApiLogo site={props.site} />
          <Tooltip placements={["bottom", "top"]}>This page shows {props.site} data</Tooltip>
        </span>
      </Match>
      <Match when={props.href}>
        <A scoped class="view" replace href={props.href} onClick={handleClick}>
          <ApiLogo site={props.site} />
          <Tooltip placements={["bottom", "top"]}>Show this page with {props.site} data</Tooltip>
        </A>
      </Match>
    </Switch>
  );
}

function ApiLogo(props) {
  return (
    <Show when={props.site === "AniList"} fallback={
      <>
        <MyAnimeListIcon scoped class="mal-logo" />
        <span class="visually-hidden">MyAnimeList</span>
      </>
    }>
      <AnilistIcon scoped class="anilist-logo" />
      <span>AniList</span>
    </Show>
  );
}

import { A } from "@solidjs/router";
import { ErrorBoundary, Match, Show, Switch } from "solid-js";
import { translateToInternalSearchParams } from "@/api/apiTranslations";
import { FormatIcon, ProgressIcon, StatusIcon } from "@/assets/icons.jsx";
import { EpisodeTime2 } from "@/components/media/EpisodeTime";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { capitalize, formatMediaDuration, formatMediaFormat, formatMediaStatus, numberCommas } from "@/utils/formatUtils.js";
import "./MediaInfo.scoped.css";

/**
 * Title, format, release and length of the media
 * @param {Object} props
 * @param {Object} [props.media] Media made with malMediaToAnilist, shows a skeleton without it
 * @param {{ episode: number, airingAt: number }} [props.nextAiringEpisode]
 */
export function MediaInfo(props) {
  const searchUrl = () => "/ani/search/" + props.media.type.toLowerCase();
  const ageParam = separator => props.media.isAdult ? separator + "age=rx" : "";
  const formatParam = () => translateToInternalSearchParams.format[props.media.format];

  return (
    <ErrorBoundary fallback="MyAnimeList media page info error">
      <div data-scope-root class="media-info">
        <Show when={props.media} fallback={
          <>
            <h1><span class="skeleton">Loading</span></h1>
            <ul class="meta"><li><span class="skeleton">Loading media details</span></li></ul>
          </>
        }>
          <div class="title">
            <h1>{props.media.title.userPreferred}</h1>
            <Show when={props.media.isAdult}>
              <A scoped class="adult" href={searchUrl() + "?age=rx"}>
                18+
                <Tooltip placements={["bottom", "top"]}>Adult content</Tooltip>
              </A>
            </Show>
          </div>
          <ul class="meta">
            <li>
              <FormatIcon scoped class="icon" />
              <Show when={props.media.format}>
                <span class="part">
                  <Show when={formatParam()} fallback={formatMediaFormat(props.media.format)}>
                    <Link href={searchUrl() + "?format=" + formatParam() + ageParam("&")}>{formatMediaFormat(props.media.format)}</Link>
                  </Show>
                </span>
              </Show>
              <span class="part">
                <Switch>
                  <Match when={props.media.seasonYear && props.media.season}>
                    <Link href={"/ani/search/anime/" + props.media.season.toLowerCase() + "-" + props.media.seasonYear + ageParam("?")}>{capitalize(props.media.season)} {props.media.seasonYear}</Link>
                  </Match>
                  <Match when={props.media.startDate?.year}>
                    <Link href={searchUrl() + "?year=" + props.media.startDate.year + ageParam("&")}>{props.media.startDate.year}</Link>
                  </Match>
                  <Match when={props.media.startDate?.year == null}>
                    <Link href={searchUrl() + "/tba" + ageParam("?")}>TBA</Link>
                  </Match>
                </Switch>
              </span>
            </li>
            <li>
              <StatusIcon scoped class="icon" />
              <Show when={props.media.status}>
                <span class="part">{formatMediaStatus(props.media.status)}</span>
              </Show>
            </li>
            <li>
              <ProgressIcon scoped class="icon" />
              <Switch>
                <Match when={props.media.episodes > 1}>
                  <span class="part">{numberCommas(props.media.episodes)} episodes</span>
                </Match>
                <Match when={props.media.format === "NOVEL" && props.media.volumes}>
                  <span class="part">{numberCommas(props.media.volumes)} volumes</span>
                </Match>
                <Match when={props.media.chapters}>
                  <span class="part">{numberCommas(props.media.chapters)} chapters</span>
                </Match>
              </Switch>
              <Show when={props.media.duration}>
                <span class="part">{formatMediaDuration(props.media.duration)}</span>
              </Show>
            </li>
          </ul>
          <Show when={props.nextAiringEpisode}>{next => (
            <p class="next-episode">
              Episode {next().episode}{" "}
              <EpisodeTime2 airingAt={next().airingAt} flavorText="airs in " day="d" hour="h" fallback={
                <EpisodeTime2 airingAt={next().airingAt} flavorText="airs in " minute=" min" fallback="has aired" />
              } />
            </p>
          )}</Show>
        </Show>
      </div>
    </ErrorBoundary>
  );
}

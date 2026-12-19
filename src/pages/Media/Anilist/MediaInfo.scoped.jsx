import { A } from "@solidjs/router";
import { Link } from "@/components/ui/Link.scoped.jsx";
import "./MediaInfo.scoped.css";
import { ErrorBoundary, Match, Show, splitProps, Switch } from "solid-js";
import { useMediaInfo } from "@/state/providers";
import { capitalize, formatMediaDuration, formatMediaFormat, formatMediaStatus, languageFromCountry, numberCommas } from "@/utils/formatUtils.js";
import { translateToInternalSearchParams } from "@/api/apiTranslations";
import { EpisodeTime2 } from "@/components/media/EpisodeTime";
import { FormatIcon, ProgressIcon, StatusIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";

export function AnilistMediaInfo(props) {
  const [local, scoping] = splitProps(props, ["class"]);
  const { anilistData } = useMediaInfo();
  const media = () => anilistData()?.data.data.Media;
  const searchUrl = () => "/ani/search/" + media().type.toLowerCase();
  const ageParam = separator => media().isAdult ? separator + "age=rx" : "";

  return (
    <ErrorBoundary fallback="Anilist media page info error">
      <div {...scoping} data-scope-root classList={{ "anilist-media-info": !local.class, [local.class]: !!local.class }}>
        <Show when={media()} fallback={
          <>
            <h1><span class="skeleton">Loading</span></h1>
            <ul class="meta"><li><span class="skeleton">Loading media details</span></li></ul>
          </>
        }>
          <div class="title">
            <h1>{media().title.userPreferred}</h1>
            <Show when={media().isAdult}>
              <A scoped class="adult" href={searchUrl() + "?age=rx"}>
                18+
                <Tooltip placements={["bottom", "top"]}>Adult content</Tooltip>
              </A>
            </Show>
          </div>
          <ul class="meta">
            <li>
              <FormatIcon scoped class="icon" />
              <Show when={media().format}>
                <span class="part">
                  <Link href={searchUrl() + "?format=" + translateToInternalSearchParams.format[media().format] + (media().countryOfOrigin !== "JP" ? "&country=" + media().countryOfOrigin : "") + ageParam("&")}>
                    {formatMediaFormat(media().format)}
                    <Show when={media().countryOfOrigin !== "JP"}> ({languageFromCountry(media().countryOfOrigin)})</Show>
                  </Link>
                </span>
              </Show>
              <span class="part">
                <Switch>
                  <Match when={media().type === "ANIME" && media().seasonYear && media().season}>
                    <Link href={"/ani/search/anime/" + media().season.toLowerCase() + "-" + media().seasonYear + ageParam("?")}>{capitalize(media().season)} {media().seasonYear}</Link>
                  </Match>
                  <Match when={media().startDate?.year}>
                    <Link href={searchUrl() + "?year=" + media().startDate.year + ageParam("&")}>{media().startDate.year}</Link>
                  </Match>
                  <Match when={media().startDate?.year == null}>
                    <Link href={searchUrl() + "/tba" + ageParam("?")}>TBA</Link>
                  </Match>
                </Switch>
              </span>
            </li>
            <li><StatusIcon scoped class="icon" /><span class="part">{formatMediaStatus(media().status)}</span></li>
            <li>
              <ProgressIcon scoped class="icon" />
              <Switch>
                <Match when={media().type === "ANIME" && media().episodes > 1}>
                  <span class="part">{numberCommas(media().episodes)} episodes</span>
                </Match>
                <Match when={media().format === "NOVEL" && media().volumes}>
                  <span class="part">{numberCommas(media().volumes)} volumes</span>
                </Match>
                <Match when={media().chapters}>
                  <span class="part">{numberCommas(media().chapters)} chapters</span>
                </Match>
              </Switch>
              <Show when={media().duration}>
                <span class="part">{formatMediaDuration(media().duration)}</span>
              </Show>
            </li>
          </ul>
          <Show when={media().nextAiringEpisode}>{next => (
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

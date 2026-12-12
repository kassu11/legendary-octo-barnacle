import { Link } from "@/components/ui/Link.scoped.jsx";
import "./MediaInfo.scoped.css";
import { A } from "@solidjs/router";
import { ErrorBoundary, For, Match, Show, splitProps, Switch } from "solid-js";
import { useMediaInfo } from "@/state/providers";
import { capitalize, formatMediaFormat, formatMediaStatus, languageFromCountry, numberCommas } from "@/utils/formatUtils.js";
import { translateToInternalSearchParams } from "@/api/apiTranslations";
import { EpisodeTime2 } from "@/components/media/EpisodeTime";

export function AnilistMediaInfo(props) {
  const [local, scoping] = splitProps(props, ["class"]);
  const { anilistData } = useMediaInfo();
  const media = () => anilistData()?.data.data.Media;
  const searchUrl = () => "/ani/search/" + media().type.toLowerCase();
  const ageQuery = () => media().isAdult ? "&age=any" : "";

  return (
    <ErrorBoundary fallback="Anilist media page info error">
      <div {...scoping} data-scope-root classList={{ "anilist-media-info": !local.class, [local.class]: !!local.class }}>
        <Show when={media()} fallback={
          <>
            <h1><span class="skeleton">Loading</span></h1>
            <ul class="meta"><li><span class="skeleton">Loading media details</span></li></ul>
            <ul class="genres" />
          </>
        }>
          <h1 class="line-clamp">{media().title.userPreferred}</h1>
          <ul class="meta">
            <li>
              <Switch>
                <Match when={media().type === "ANIME" && media().seasonYear && media().season}>
                  <Link href={"/ani/search/anime/" + media().season.toLowerCase() + "-" + media().seasonYear}>{capitalize(media().season)} {media().seasonYear}</Link>
                </Match>
                <Match when={media().startDate?.year}>
                  <Link href={searchUrl() + "?year=" + media().startDate.year}>{media().startDate.year}</Link>
                </Match>
                <Match when={media().startDate?.year == null}>
                  <Link href={searchUrl() + "/tba"}>TBA</Link>
                </Match>
              </Switch>
            </li>
            <Show when={media().format}>
              <li>
                <Link href={searchUrl() + "?format=" + translateToInternalSearchParams.format[media().format] + (media().countryOfOrigin !== "JP" ? "&country=" + media().countryOfOrigin : "")}>
                  {formatMediaFormat(media().format)}
                  <Show when={media().countryOfOrigin !== "JP"}> ({languageFromCountry(media().countryOfOrigin)})</Show>
                </Link>
              </li>
            </Show>
            <li>{formatMediaStatus(media().status)}</li>
            <Switch>
              <Match when={media().type === "ANIME" && media().episodes > 1}>
                <li>{numberCommas(media().episodes)} episodes</li>
              </Match>
              <Match when={media().format === "NOVEL" && media().volumes}>
                <li>{numberCommas(media().volumes)} volumes</li>
              </Match>
              <Match when={media().chapters}>
                <li>{numberCommas(media().chapters)} chapters</li>
              </Match>
            </Switch>
            <Show when={media().duration}>
              <li>{media().duration} min</li>
            </Show>
          </ul>
          <Show when={media().nextAiringEpisode}>{next => (
            <p class="next-episode">
              Episode {next().episode}{" "}
              <EpisodeTime2 airingAt={next().airingAt} flavorText="airs in " day="d" hour="h" fallback={
                <EpisodeTime2 airingAt={next().airingAt} flavorText="airs in " minute=" min" fallback="has aired" />
              } />
            </p>
          )}</Show>
          <ul class="genres">
            <For each={media().genres}>{genre => (
              <li>
                <A scoped class="genre" href={searchUrl() + "?genre=" + encodeURIComponent(genre) + ageQuery()}>{genre}</A>
              </li>
            )}</For>
          </ul>
        </Show>
      </div>
    </ErrorBoundary>
  );
}

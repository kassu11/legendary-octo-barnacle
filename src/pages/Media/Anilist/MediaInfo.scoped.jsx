import { Link } from "@/components/ui/Link.scoped.jsx";
import "./MediaInfo.scoped.css";
import { ErrorBoundary, Match, Show, splitProps, Switch } from "solid-js";
import { useMediaInfo } from "@/state/providers";
import { capitalize, formatMediaFormat, formatMediaSource, formatMediaStatus, languageFromCountry, numberCommas } from "@/utils/formatUtils.js";
import { translateToInternalSearchParams } from "@/api/apiTranslations";

export function AnilistMediaInfo(props) {
  const [local, scoping] = splitProps(props, ["class"]);
  const { anilistData } = useMediaInfo();

  return (
    <ErrorBoundary fallback="Anilist media page info error">
      <div {...scoping} data-scope-root classList={{ "anilist-media-info": !local.class, [local.class]: !!local.class }}>
        <Show when={anilistData()}>
          <h1>{anilistData()?.data.data.Media.title.userPreferred}</h1>
          <ul class="flex-bullet-separator">
            <li>
              <Switch>
                <Match when={anilistData()?.data.data.Media.type === "MANGA"}>
                  <Switch>
                    <Match when={anilistData()?.data.data.Media.startDate?.year}>
                      <Link href={"/ani/search/manga?year=" + anilistData()?.data.data.Media.startDate.year}>{anilistData()?.data.data.Media.startDate.year}</Link>
                    </Match>
                    <Match when={anilistData()?.data.data.Media.startDate?.year == null}>
                      <Link href="/ani/search/manga/tba">TBA</Link>
                    </Match>
                  </Switch>
                </Match>
                <Match when={anilistData()?.data.data.Media.type === "ANIME"}>
                  <Switch>
                    <Match when={anilistData()?.data.data.Media.seasonYear && anilistData()?.data.data.Media.season}>
                      <Link href={"/ani/search/anime/" + anilistData()?.data.data.Media.season.toLowerCase() + "-" + anilistData()?.data.data.Media.seasonYear}>{capitalize(anilistData()?.data.data.Media.season)} {anilistData()?.data.data.Media.seasonYear}</Link>
                    </Match>
                    <Match when={anilistData()?.data.data.Media.startDate?.year}>
                      <Link href={"/ani/search/anime?year=" + anilistData()?.data.data.Media.startDate.year}>{anilistData()?.data.data.Media.startDate.year}</Link>
                    </Match>
                    <Match when={anilistData()?.data.data.Media.startDate?.year == null}>
                      <Link href="/ani/search/anime/tba">TBA</Link>
                    </Match>
                  </Switch>
                </Match>
              </Switch>
            </li>
            <Show when={anilistData()?.data.data.Media.format}>
              <li>
                <Switch>
                  <Match when={anilistData()?.data.data.Media.countryOfOrigin !== "JP"}>
                    <Link href={"/ani/search/" + anilistData()?.data.data.Media.type.toLowerCase() + "?format=" + translateToInternalSearchParams.format[anilistData()?.data.data.Media.format] + "&country=" + anilistData()?.data.data.Media.countryOfOrigin}>
                      {formatMediaFormat(anilistData()?.data.data.Media.format)} ({languageFromCountry(anilistData()?.data.data.Media.countryOfOrigin)})
                    </Link>
                  </Match>
                  <Match when={anilistData()?.data.data.Media.countryOfOrigin === "JP"}>
                    <Link href={"/ani/search/" + anilistData()?.data.data.Media.type.toLowerCase() + "?format=" + translateToInternalSearchParams.format[anilistData()?.data.data.Media.format]}>
                      {formatMediaFormat(anilistData()?.data.data.Media.format)}
                    </Link>
                  </Match>
                </Switch>
              </li>
            </Show>
            <li>{formatMediaStatus(anilistData()?.data.data.Media.status)}</li>
          </ul>
          <ul class="facts">
            <Show when={anilistData()?.data.data.Media.source}>
              <li>Source: 
                <Link href={"/ani/search/" + anilistData()?.data.data.Media.type.toLowerCase() + "?source=" + translateToInternalSearchParams.source[anilistData()?.data.data.Media.source]}>
                  {formatMediaSource(anilistData()?.data.data.Media.source)}
                </Link>
              </li>
            </Show>
            <li>Members: {numberCommas(anilistData()?.data.data.Media.popularity)}</li>
            <li>Favourites: {numberCommas(anilistData()?.data.data.Media.favourites)}</li>
          </ul>
        </Show>
      </div>
    </ErrorBoundary>
  );
}

import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { BulletList } from "@/components/ui/BulletList.scoped.jsx";
import { A, useParams } from "@solidjs/router";
import { MediaInfoContext, useMediaInfo } from "@/state/providers.js";
import { queries } from "@/api/api.js";
import { localizations, mediaStatuses } from "@/constants/constants.js";
import { capitalize, numberCommas, plural } from "@/utils/formatUtils.js";
import { arrayUtils, statusUtils, urlUtils } from "@/utils/utils.js";
import { createEffect, createRenderEffect, createSignal, ErrorBoundary, For, Match, on, Show, Switch } from "solid-js";
import "./MediaJikanIndex.scoped.css";
import { TrailerOld } from "./TrailerOld.scoped.jsx";
import { FavouriteToggleOld } from "@/components/FavouriteToggleOld.scoped.jsx";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { MalCharacterCard, MalStaffCard } from "@/components/Cards/Cards.scoped.jsx";
import { MediaPageScoresOld } from "./ScoresOld.scoped.jsx";
import { ExternalLinksOld } from "./ExternalLinksOld.scoped.jsx";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { isTypeFunction } from "@/utils/functionUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { MediaPageApiSwitcherOld } from "./MediaPageApiSwitcherOld.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { createPageLoading } from "@/state/pageHeight";

export function MediaInfoWrapperJikan(props) {
  const params = useParams();

  const [time, startTimer, stopTimer] = createTimer();
  const [jikanData, setJikanData] = createSignal(undefined, { equals: false });
  const [jikanLoading, setJikanLoading] = createSignal(false);
  createPageLoading(() => jikanLoading() && !jikanData());
  const jikanController = createCleanUpAbortController();
  let jikanFetcher;
  createEffect(() => {
    const signal = jikanController.abortAndRenew();

    jikanFetcher = createJsonGetFetcher(queries.myAnimeListMediaById, { id: params.id, type: params.type }, signal);

    sendFetcher(jikanFetcher, {
      name: "Jikan media page",
      onFetch: () => jikanController.disable(),
      onStart: () => {
        startTimer();
        setJikanLoading(true);
      },
      onStop: time => {
        stopTimer(time);
        setJikanLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === jikanFetcher.cacheKey) setJikanData(res);
      }
    });
  });

  const [anilistData, setAnilistData] = createSignal(undefined, { equals: false });
  const mutateBothAnilistData = mutate => {
    setAnilistData(data => {
      if (isTypeFunction(mutate)) mutate = mutate(data);
      setFetcherValueToStorage(mutate);
      return mutate;
    });
  }

  const aniController = createCleanUpAbortController();
  let aniFetcher;
  createEffect(() => {
    const signal = aniController.abortAndRenew();

    aniFetcher = createAnilistFetcher(queries.anilistMediaById, { idMal: params.id, type: params.type.toUpperCase() }, signal);

    sendAnilistFetcher(aniFetcher, {
      name: "Anilist media page (jikan)",
      onFetch: () => aniController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === aniFetcher.cacheKey) setAnilistData(res);
      }
    });
  });

  const [isFavourite, setIsFavourite] = createSignal();
  createRenderEffect(on(anilistData, apiResponse => {
    setIsFavourite(apiResponse?.data.data.Media?.isFavourite ?? false);
  }));

  const mutateBothFavourite = (isFavourite, variables) => {
    const id = variables[anilistData()?.data.data.Media?.type] ?? null;
    if (anilistData()?.data.data.Media?.id === id) {
      setIsFavourite(isFavourite);
      mutateBothAnilistData(api => {
        api.data.isFavourite = isFavourite;
        return api;
      });
    }
  };

  return (
    <ErrorBoundary fallback="Jikan media error">
      <MediaInfoContext.Provider value={{anilistData, jikanData}}>
        <div class="pg-media-info-jikan">
          <Show when={jikanData()}>
            <aside class="left">
              <img src={jikanData().data.data.images.webp.large_image_url} alt="Cover"/>
              <MediaPageApiSwitcherOld anilistData={anilistData} jikanData={jikanData} />
              <MediaPageScoresOld />
              <FavouriteToggleOld
                checked={isFavourite()}
                onChange={setIsFavourite}
                idType={anilistData()?.data.data.Media?.type}
                variableId={anilistData()?.data.data.Media?.id}
                anilistValue={anilistData()?.data.data.Media?.favourites}
                jikanValue={jikanData()?.data.data.favorites}
                mutateCache={mutateBothFavourite}
              />
              <TrailerOld id={jikanData()?.data.data.trailer?.youtube_id} site="youtube"/>
              <Show when={jikanData()?.data.data.studios?.length}>
                <div class="studio-list">
                  <h2>Studios</h2>
                  <ol>
                    <For each={jikanData()?.data.data.studios}>{studio => (
                      <li>
                        <Link external href={studio.url}>{studio.name}</Link>
                      </li>
                    )}</For>
                  </ol>
                </div>
              </Show>
              <Show when={jikanData()?.data.data.producers?.length}>
                <div class="studio-list">
                  <h2>Producers</h2>
                  <ol>
                    <For each={jikanData()?.data.data.producers}>{producer => (
                      <li>
                        <Link external href={producer.url}>{producer.name}</Link>
                      </li>
                    )}</For>
                  </ol>
                </div>
              </Show>
              <ExternalLinksOld externalLinks={jikanData()?.data.data.external}/>
            </aside>
          </Show>
          <div class="body">
            <Show when={jikanData()}>
              <p class="time">{formatMSToString(time())}</p>
              <div class="header">
                <h1>{jikanData().data.data.title}</h1>
                <BulletList scoped class="facts">
                  <li>
                    <Switch>
                      <Match when={jikanData().data.data.year && jikanData().data.data.season}>
                        <Link href={"/ani/search/" + params.type + "?year=" + jikanData().data.data.year + "&season=" + jikanData().data.data.season + "&malSearch=true"}>{capitalize(jikanData().data.data.season)} {jikanData().data.data.year}</Link>
                      </Match>
                      <Match when={jikanData().data.data.season}>
                        <Link href={"/ani/search/" + params.type + "?season=" + jikanData().data.data.season + "&malSearch=true"}>{capitalize(jikanData().data.data.season)}</Link>
                      </Match>
                      <Match when={jikanData().data.data.year}>
                        <Link href={"/ani/search/" + params.type + "?year=" + jikanData().data.data.year + "&malSearch=true"}>{jikanData().data.data.year}</Link>
                      </Match>
                      <Match
                        when={jikanData().data.data.aired?.prop?.from?.year || jikanData().data.data.published?.prop?.from?.year}>{year => (
                        <Link href={"/ani/search/" + params.type + "?year=" + year() + "&malSearch=true"}>{year()}</Link>
                      )}</Match>
                      <Match
                        when={jikanData().data.data.aired?.prop?.to?.year || jikanData().data.data.published?.prop?.to?.year}>{year => (
                        <Link href={"/ani/search/" + params.type + "?year=" + year() + "&malSearch=true"}>{year()}</Link>
                      )}</Match>
                      <Match when={jikanData().data.data.status == mediaStatuses.jikan.NotYetAired}>
                        <Link href={"/ani/search/" + params.type + "/tba"}>TBA</Link>
                      </Match>
                    </Switch>
                  </li>
                  <li>
                    <Link href={"/ani/search/" + params.type + "?format=" + jikanData().data.data.type.toLowerCase() + "&malSearch=true"}>{jikanData().data.data.type}</Link>
                  </li>
                  <li>{statusUtils.jikanEnumToFlavorText(jikanData()?.data.data.status)}</li>
                </BulletList>
                <ul>
                  <Show when={jikanData()?.data.data.source}>
                    <li>Source:{" "}
                      <Link href={"/ani/search/" + params.type + "?source=" + jikanData().data.data.source}>
                        {jikanData()?.data.data.source}
                      </Link>
                    </li>
                  </Show>
                  <li>Members: {numberCommas(jikanData().data.data.members || 0) || "N/A"}</li>
                  <li>Ranked: #{jikanData().data.data.rank || "N/A"}</li>
                  <li>Popularity: #{jikanData().data.data.popularity || "N/A"}</li>
                  <Show when={jikanData().data.data.authors?.length}>{size => (
                    <li>Author{plural(size())}:
                      <For each={jikanData().data.data.authors}>{(author, i) => (
                        <>
                          <Link href={urlUtils.jikanStaffUrl(author)}>{author.name}</Link>
                          <Show when={i() < size() - 1}> & </Show>
                        </>
                      )}</For>
                    </li>
                  )}</Show>
                </ul>
              </div>
            </Show>
            {props.children}
          </div>
        </div>
      </MediaInfoContext.Provider>
    </ErrorBoundary>
  );
}

export function MediaInfoHomeJikan() {
  const params = useParams();
  const { jikanData } = useMediaInfo();

  const [charTime, startCharTimer, stopCharTimer] = createTimer();
  const [staffTime, startStaffTimer, stopStaffTimer] = createTimer();
  const [charData, setCharData] = createSignal(undefined, { equals: false });
  const [staffData, setStaffData] = createSignal(undefined, { equals: false });
  const [charLoading, setCharLoading] = createSignal(false);
  createPageLoading(() => charLoading() && !charData());
  const charController = createCleanUpAbortController();
  const [staffLoading, setStaffLoading] = createSignal(false);
  createPageLoading(() => staffLoading() && !staffData());
  const staffController = createCleanUpAbortController();
  let charFetcher, staffFetcher;
  createEffect(() => {
    const charSignal = charController.abortAndRenew();
    const staffSignal = staffController.abortAndRenew();

    charFetcher = createJsonGetFetcher(queries.myAnimeListMediaCharactersById, { id: params.id, type: params.type }, charSignal);

    sendFetcher(charFetcher, {
      name: "Jikan characters",
      onFetch: () => charController.disable(),
      onStart: () => {
        startCharTimer();
        setCharLoading(true);
      },
      onStop: time => {
        stopCharTimer(time);
        setCharLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === charFetcher.cacheKey) setCharData(res);
      }
    });

    if (params.type !== localizations.anime) return;
    staffFetcher = createJsonGetFetcher(queries.myAnimeListAnimeStaffById, { id: params.id }, staffSignal);

    sendFetcher(staffFetcher, {
      name: "Jikan staff",
      onFetch: () => staffController.disable(),
      onStart: () => {
        startStaffTimer();
        setStaffLoading(true);
      },
      onStop: time => {
        stopStaffTimer(time);
        setStaffLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === staffFetcher.cacheKey) setStaffData(res);
      }
    });
  });

  return (
    <>
      <Show when={jikanData()}>
        <Show when={jikanData().data.data.synopsis}>
          <div class="pg-media-jikan-desc">
            <Markdown text={jikanData().data.data.synopsis} />
          </div>
        </Show>
        <Show when={jikanData().data.data.background}>
          <div>
            <strong>Background</strong>
            <Markdown text={jikanData().data.data.background} />
          </div>
        </Show>
        <Show when={jikanData().data.data.relations?.length}>
          <div class="relations">
            <h2>Relations</h2>
            <ol class="relations-grid">
              <For each={jikanData().data.data.relations}>{relation => (
                <For each={relation.entry}>{entry => (
                  <li>
                    <A scoped class="item" href={urlUtils.jikanMediaUrl(entry.type, { mal_id: entry.mal_id, title: entry.name })}>
                      <p class="name line-clamp">{entry.name}</p>
                      <p class="type">{relation.relation} ({capitalize(entry.type)})</p>
                    </A>
                  </li>
                )}</For>
              )}</For>
            </ol>
          </div>
        </Show>
        <Show when={charData()}>
          <div>
            <p>{formatMSToString(charTime())}</p>
            <SectionHeader href="characters" title="Characters" />
            <ol class="cards">
              <For each={charData().data.data.slice(0, 6)}>{({voice_actors, ...rest}) => (
                <MalCharacterCard
                  voiceActor={arrayUtils.findOrFirst(voice_actors, (({language}) => (language === localizations.Japanese)))}
                  {...rest}
                />
              )}</For>
            </ol>
          </div>
        </Show>
        <Show when={staffData()}>
          <div>
            <p>{formatMSToString(staffTime())}</p>
            <SectionHeader href="staff" title="Staff" />
            <ol class="cards">
              <For each={staffData().data.data.slice(0, 6)}>{({person, positions}) => (
                <MalStaffCard staff={person} positions={positions} />
              )}</For>
            </ol>
          </div>
        </Show>
      </Show>
    </>
  );
}

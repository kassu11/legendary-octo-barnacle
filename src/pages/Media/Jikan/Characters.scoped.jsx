import { A } from "@solidjs/router";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { malCharacterUrl, malPersonName, malStaffUrl } from "@/utils/malUtils.js";
import { compareCharacterRelevance } from "./entityRelevance.js";
import "./Characters.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_COUNT = 6;
const LOADERS = Array(PREVIEW_COUNT).fill(0);

/**
 * @param {Object} props
 * @param {number} props.id MyAnimeList id of the media
 * @param {"anime"|"manga"} props.type
 * @param {string} props.href
 */
export function CharactersPreview(props) {
  const id = createMemo(() => props.id);
  const mediaType = createMemo(() => props.type);
  const [charactersData, setCharactersData] = createSignal();
  const [charactersLoading, setCharactersLoading] = createSignal(false);
  createPageLoading(() => charactersLoading() && !charactersData());

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    const current = fetcher = createJsonGetFetcher(queries.myAnimeListMediaCharactersById, { id: id(), type: mediaType() }, signal);
    setCharactersData(undefined);
    sendFetcher(fetcher, {
      name: "Tenrai characters",
      sessionCache: false,
      onFetch: () => controller.disable(),
      onStart: () => setCharactersLoading(true),
      onStop: () => {
        if (current === fetcher) setCharactersLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setCharactersData(res.data.data);
      },
    });
  });

  const characters = createMemo(() => charactersData()?.toSorted(compareCharacterRelevance).slice(0, PREVIEW_COUNT));

  return (
    <ErrorBoundary fallback={<PageMessage>Characters error</PageMessage>}>
      <Show when={characters() ? characters().length : charactersLoading()}>
        <div class="character-container">
          <SectionHeader subNavigation href={props.href} title="Characters" />
          <ol class="characters">
            <For each={characters()} fallback={<For each={LOADERS}>{() => <li class="character loader" />}</For>}>{({ character, role, voice_actors }) => (
              <li class="character">
                <A scoped href={malCharacterUrl(character)} class="character-left">
                  <img src={character.images.webp.image_url} alt="Character" />
                  <div class="content">
                    <p class="line-clamp">{malPersonName(character.name)}</p>
                    <p>{role}</p>
                  </div>
                </A>
                <Show when={voice_actors?.find(actor => actor.language === "Japanese")}>{actor => (
                  <A scoped href={malStaffUrl(actor().person)} class="character-right">
                    <div class="content">
                      <p class="line-clamp">{malPersonName(actor().person.name)}</p>
                      <p>{actor().language}</p>
                    </div>
                    <img src={actor().person.images.jpg.image_url} alt="Voice actor" />
                  </A>
                )}</Show>
              </li>
            )}</For>
          </ol>
        </div>
      </Show>
    </ErrorBoundary>
  );
}

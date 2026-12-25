import "./MediaJikanCharactersIndex.scoped.css";
import { useParams } from "@solidjs/router";
import { useMediaInfo } from "@/state/providers.js";
import { queries } from "@/api/api.js";
import { localizations } from "@/constants/constants.js";
import { createLocalStorageSignal } from "@/utils/localStorageUtils.js";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { MalCharacterCard } from "@/components/Cards/Cards.scoped.jsx";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { createPageLoading } from "@/state/pageHeight";

export function MediaInfoCharactersJikan() {
  const params = useParams();
  const { jikanData } = useMediaInfo();

  const [charTime, startCharTimer, stopCharTimer] = createTimer();
  const [jikanCharactersData, setCharData] = createSignal(undefined, { equals: false });
  const [charactersLoading, setCharactersLoading] = createSignal(false);
  createPageLoading(() => charactersLoading() && !jikanCharactersData());
  const charController = createCleanUpAbortController();
  let charFetcher;
  createEffect(() => {
    const signal = charController.abortAndRenew();

    charFetcher = createJsonGetFetcher(queries.myAnimeListMediaCharactersById, { id: params.id, type: params.type }, signal);

    sendFetcher(charFetcher, {
      name: "Jikan characters",
      onFetch: () => charController.disable(),
      onStart: () => {
        startCharTimer();
        setCharactersLoading(true);
      },
      onStop: time => {
        stopCharTimer(time);
        setCharactersLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === charFetcher.cacheKey) setCharData(res);
      }
    });
  });

  const [language, setLanguage] = createLocalStorageSignal(localizations.Japanese);
  const languages = createMemo(() => {
    const uniqueLanguages = new Set();
    const characters = jikanCharactersData()?.data.data;
    if (!characters?.length) {
      return [];
    }

    characters.forEach(char => {
      char.voice_actors?.forEach(actor => uniqueLanguages.add(actor.language));
    });

    const returnValues = [...uniqueLanguages].sort();

    setLanguage(lang => uniqueLanguages.has(lang) ? lang : returnValues[0]);

    return returnValues;
  });

  return (
    <ErrorBoundary fallback="MAL characters error">
      <Show when={jikanData()}>
        <Show when={jikanCharactersData()}>
          <div>
            <p>{formatMSToString(charTime())}</p>
            <Show when={languages().length}>
              <select aria-label="Voice actor language" onChange={e => setLanguage(e.target.value)} value={language()}>
                <For each={languages()}>{lang => (
                  <option value={lang}>{lang}</option>
                )}</For>
              </select>
            </Show>
            <ol class="cards" classList={{ manga: params.type === "manga" }}>
              <For each={jikanCharactersData().data.data}>{({voice_actors, ...rest}) => (
                <MalCharacterCard
                  voiceActor={voice_actors?.find(actor => (actor.language === language()))}
                  language={language()}
                  {...rest}
                />
              )}</For>
            </ol>
          </div>
        </Show>
      </Show>
    </ErrorBoundary>
  );
}

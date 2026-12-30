import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { malDescription, malMediaKey, malPersonName } from "@/utils/malUtils.js";
import { EntityPage } from "./EntityPage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

export function CharacterJikan() {
  const params = useParams();
  const [characterData, setCharacterData] = createSignal();
  const [characterLoading, setCharacterLoading] = createSignal(false);
  createPageLoading(() => characterLoading() && !characterData());

  createEffect(() => {
    setPageTitle(`${characterData() ? malPersonName(characterData().name) : "Character"} - LOB`);
  });

  const characterController = createCleanUpAbortController();
  let characterFetcher;
  createEffect(() => {
    const signal = characterController.abortAndRenew();
    characterFetcher = createJsonGetFetcher(queries.myAnimeListCharacterById, { id: params.id }, signal);
    setCharacterData(undefined);

    sendFetcher(characterFetcher, {
      name: "Tenrai character",
      sessionCache: false,
      onFetch: () => characterController.disable(),
      onStart: () => setCharacterLoading(true),
      onStop: () => setCharacterLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === characterFetcher.cacheKey) setCharacterData(res.data.data);
      }
    });
  });

  const entries = createMemo(() => {
    if (!characterData()) return undefined;
    const list = [];
    for (const type of ["anime", "manga"]) {
      for (const { role, [type]: media } of characterData()[type]) {
        list.push({ key: malMediaKey(type, media.mal_id), type, media, filterRoles: [role.toLowerCase()], characterRole: { characterRole: role, voiceActorRoles: [] } });
      }
    }
    return list;
  });

  return (
    <EntityPage
      typeSelect
      characterFilters
      cacheKey={`mal-character-${params.id}`}
      loaded={!!characterData()}
      loading={characterLoading()}
      image={characterData()?.images.webp.image_url}
      name={characterData() && malPersonName(characterData().name)}
      alternativeNames={characterData() && [characterData().name_kanji, ...characterData().nicknames]}
      favourites={characterData()?.favorites}
      malUrl={characterData()?.url}
      description={malDescription(characterData()?.about)}
      voiceActors={characterData()?.voices}
      entries={entries()}
    />
  );
}

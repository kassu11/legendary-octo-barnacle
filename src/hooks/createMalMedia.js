import { batch, createEffect, createMemo, createSignal } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { authUserData } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { malMediaKey, malMediaToAnilist } from "@/utils/malUtils.js";

const DETAILS_PER_FETCH = 100;
const ANILIST_MEDIA_PER_FETCH = 400;

// MyAnimeList data stays when both sites have the value
const ANILIST_FALLBACK_FIELDS = ["format", "status", "episodes", "chapters", "volumes", "duration", "season", "seasonYear", "startDate", "endDate", "studios"];

const chunk = (ids, size) => {
  const chunks = [];
  for (let i = 0; i < ids.length; i += size) chunks.push(ids.slice(i, i + size));
  return chunks;
};

/**
 * Media of MyAnimeList entries in the shape of AniList media. The entries are shown right away, then the details from MyAnimeList
 * and the list status, id and banner from AniList are added when they have loaded.
 * Media that AniList doesn't have stay without an id.
 * Lists that are sorted or filtered by the details have to wait for them, otherwise the shown cards would change their places
 * @param {() => { type: "anime"|"manga", media: Object }[] | undefined} entries Media with full details (genres) don't fetch them again
 * @returns {[() => Map<string, { media: Object, modified: number }>, () => boolean, () => boolean]} Media by malMediaKey, are the MyAnimeList details loading and is the AniList data loading
 */
export function createMalMedia(entries) {
  const [detailsData, setDetailsData] = createSignal(new Map(), { equals: false });
  const [anilistMediaData, setAnilistMediaData] = createSignal(new Map(), { equals: false });

  // A text, so refetched entries with the same ids don't start the requests again
  const requestedIds = createMemo(() => {
    const ids = { anime: new Set(), manga: new Set() };
    const detailIds = { anime: new Set(), manga: new Set() };
    for (const { type, media } of entries() || []) {
      ids[type].add(media.mal_id);
      if (!media.genres) detailIds[type].add(media.mal_id);
    }
    const sorted = set => [...set].sort((a, b) => a - b);
    return JSON.stringify({
      ids: { anime: sorted(ids.anime), manga: sorted(ids.manga) },
      detailIds: { anime: sorted(detailIds.anime), manga: sorted(detailIds.manga) },
    });
  });

  // The requested ids that have been loaded
  const [loadedDetails, setLoadedDetails] = createSignal();
  const [loadedAnilist, setLoadedAnilist] = createSignal();

  const mediaController = createCleanUpAbortController();
  let currentIds;
  createEffect(() => {
    const signal = mediaController.abortAndRenew();
    const requested = currentIds = requestedIds();
    const { ids, detailIds } = JSON.parse(requested);
    const detailFetchers = new Map();
    const anilistFetchers = new Map();
    for (const type of ["anime", "manga"]) {
      for (const idsChunk of chunk(detailIds[type], DETAILS_PER_FETCH)) {
        detailFetchers.set(createJsonGetFetcher(queries.myAnimeListMediasByIds, { type, ids: idsChunk }, signal), type);
      }
      for (const idMal_in of chunk(ids[type], ANILIST_MEDIA_PER_FETCH)) {
        anilistFetchers.set(createAnilistFetcher(queries.anilistGetMediasWithIds(idMal_in.length), { idMal_in, type: type.toUpperCase() }, signal), type);
      }
    }
    const pendingDetails = new Set(detailFetchers.keys());
    const pendingAnilist = new Set(anilistFetchers.keys());
    if (!pendingDetails.size) setLoadedDetails(requested);
    if (!pendingAnilist.size) setLoadedAnilist(requested);

    const finishDetails = fetcher => {
      pendingDetails.delete(fetcher);
      if (!pendingDetails.size && requested === currentIds) setLoadedDetails(requested);
    };
    const finishAnilist = fetcher => {
      pendingAnilist.delete(fetcher);
      if (!pendingAnilist.size && requested === currentIds) setLoadedAnilist(requested);
    };

    for (const [fetcher, type] of detailFetchers) {
      sendFetcher(fetcher, {
        name: "Tenrai media details",
        sessionCache: false,
        onFetch: () => mediaController.disable(),
        onStop: () => finishDetails(fetcher),
        setValue: res => batch(() => {
          setDetailsData(details => {
            for (const media of res.data.data) details.set(malMediaKey(type, media.mal_id), media);
            return details;
          });
          finishDetails(fetcher);
        }),
      });
    }

    for (const [fetcher, type] of anilistFetchers) {
      sendAnilistFetcher(fetcher, {
        name: "Anilist media with mal ids",
        sessionCache: false,
        onFetch: () => mediaController.disable(),
        onStop: () => finishAnilist(fetcher),
        setValue: res => batch(() => {
          setAnilistMediaData(medias => {
            for (const page of Object.values(res.data.data)) {
              for (const media of page.media) medias.set(malMediaKey(type, media.idMal), { media, modified: res.modified });
            }
            return medias;
          });
          finishAnilist(fetcher);
        }),
      });
    }
  });

  const detailsLoading = createMemo(() => !!entries() && loadedDetails() !== requestedIds());
  const anilistLoading = createMemo(() => !!entries() && loadedAnilist() !== requestedIds());

  const malMedia = createMemo(() => {
    const titleLanguage = authUserData()?.data.options?.titleLanguage;
    const medias = new Map();
    for (const { type, media: entryMedia } of entries() || []) {
      const key = malMediaKey(type, entryMedia.mal_id);
      if (medias.has(key)) continue;

      const media = malMediaToAnilist({ ...entryMedia, ...detailsData().get(key) }, type, titleLanguage);
      const anilist = anilistMediaData().get(key);
      if (anilist) {
        media.anilist = anilist.media;
        media.id = anilist.media.id;
        media.bannerImage = anilist.media.bannerImage;
        media.coverImage.color = anilist.media.coverImage.color;
        media.mediaListEntry = anilist.media.mediaListEntry;
        media.nextAiringEpisode = anilist.media.nextAiringEpisode;
        // The genre links open the AniList search, which doesn't know every MyAnimeList genre
        media.genres = anilist.media.genres;
        for (const field of ANILIST_FALLBACK_FIELDS) media[field] ??= anilist.media[field];
      }
      medias.set(key, { media, modified: anilist?.modified });
    }
    return medias;
  });

  return [malMedia, detailsLoading, anilistLoading];
}

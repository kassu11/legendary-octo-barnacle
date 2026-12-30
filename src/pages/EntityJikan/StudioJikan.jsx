import { useParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createSignal } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { formatTimeToDate } from "@/utils/formatUtils.js";
import { malDescription, malMediaKey } from "@/utils/malUtils.js";
import { EntityPage } from "./EntityPage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

export function StudioJikan() {
  const params = useParams();
  const [studioData, setStudioData] = createSignal();
  const [studioLoading, setStudioLoading] = createSignal(false);
  createPageLoading(() => studioLoading() && !studioData());

  const studioName = () => studioData()?.titles.find(title => title.type === "Default")?.title;

  createEffect(() => {
    setPageTitle(`${studioName() || "Studio"} - LOB`);
  });

  const studioController = createCleanUpAbortController();
  let studioFetcher;
  createEffect(() => {
    const signal = studioController.abortAndRenew();
    studioFetcher = createJsonGetFetcher(queries.myAnimeListProducerById, { id: params.id }, signal);
    setStudioData(undefined);

    sendFetcher(studioFetcher, {
      name: "Tenrai studio",
      onFetch: () => studioController.disable(),
      onStart: () => setStudioLoading(true),
      onStop: () => setStudioLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === studioFetcher.cacheKey) setStudioData(res.data.data);
      }
    });
  });

  const [mediaPagesData, setMediaPagesData] = createSignal([], { equals: false });
  const [lastMediaPage, setLastMediaPage] = createSignal();
  const mediaController = createCleanUpAbortController();
  let currentStudioId;
  createEffect(() => {
    const signal = mediaController.abortAndRenew();
    const id = currentStudioId = params.id;
    const requestedPages = new Set();
    batch(() => {
      setMediaPagesData([]);
      setLastMediaPage(undefined);
    });

    // The first page tells how many pages there are, so the other pages are requested after it
    const fetchPage = page => {
      if (requestedPages.has(page)) return;
      requestedPages.add(page);

      sendFetcher(createJsonGetFetcher(queries.myAnimeListProducerMedia, { id, page }, signal), {
        name: "Tenrai studio media",
        sessionCache: false,
        onFetch: () => mediaController.disable(),
        setValue: res => {
          if (id !== currentStudioId) return;
          batch(() => {
            setMediaPagesData(pages => {
              pages[page - 1] = res.data.data;
              return pages;
            });
            if (page === 1) setLastMediaPage(res.data.pagination.last_visible_page);
          });
          if (page === 1) {
            for (let i = 2; i <= res.data.pagination.last_visible_page; i++) fetchPage(i);
          }
        }
      });
    };
    fetchPage(1);
  });

  const entries = createMemo(() => {
    if (!lastMediaPage()) return undefined;
    const entriesByKey = new Map();
    for (let i = 0; i < lastMediaPage(); i++) {
      if (!mediaPagesData()[i]) return undefined;
      for (const media of mediaPagesData()[i]) {
        const key = malMediaKey("anime", media.mal_id);
        entriesByKey.set(key, { key, type: "anime", media, filterRoles: [] });
      }
    }
    return [...entriesByKey.values()];
  });

  const alternativeNames = () => studioData()?.titles.filter(title => title.type !== "Default").map(title => title.title);

  return (
    <EntityPage
      logo
      cacheKey={`mal-studio-${params.id}`}
      loaded={!!studioData()}
      loading={studioLoading()}
      image={studioData()?.images.jpg.image_url}
      name={studioName()}
      alternativeNames={alternativeNames()}
      favourites={studioData()?.favorites}
      malUrl={studioData()?.url}
      info={studioData()?.established ? [{ label: "Established", text: formatTimeToDate(studioData().established) }] : []}
      links={studioData()?.external}
      description={malDescription(studioData()?.about)}
      entries={entries()}
    />
  );
}

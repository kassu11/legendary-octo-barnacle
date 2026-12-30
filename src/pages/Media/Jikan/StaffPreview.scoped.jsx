import { A } from "@solidjs/router";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { malPersonName, malStaffUrl } from "@/utils/malUtils.js";
import { compareStaffRelevance, mangaStaff } from "./entityRelevance.js";
import "./StaffPreview.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_COUNT = 8;
const LOADERS = Array(PREVIEW_COUNT).fill(0);

/**
 * @param {Object} props
 * @param {number} props.id MyAnimeList id of the media
 * @param {"anime"|"manga"} props.type
 * @param {{ mal_id: number, name: string, role: string }[]} [props.authors] Authors of a manga
 * @param {string} props.href
 */
export function StaffPreviewJikan(props) {
  const id = createMemo(() => props.id);
  const mediaType = createMemo(() => props.type);
  const [staffData, setStaffData] = createSignal();
  const [staffLoading, setStaffLoading] = createSignal(false);
  createPageLoading(() => staffLoading() && !staffData());

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    const type = mediaType();
    const current = fetcher = createJsonGetFetcher(type === "anime" ? queries.myAnimeListAnimeStaffById : queries.myAnimeListMangaStaffById, { id: id() }, signal);
    setStaffData(undefined);
    sendFetcher(fetcher, {
      name: "Tenrai staff",
      sessionCache: false,
      onFetch: () => controller.disable(),
      onStart: () => setStaffLoading(true),
      onStop: () => {
        if (current === fetcher) setStaffLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setStaffData({ type, list: res.data.data });
      },
    });
  });

  const staff = createMemo(() => {
    if (!staffData()) return undefined;
    const list = staffData().type === "anime" ? staffData().list : mangaStaff(props.authors, staffData().list);
    return list.toSorted(compareStaffRelevance).slice(0, PREVIEW_COUNT);
  });

  return (
    <ErrorBoundary fallback={<PageMessage>MyAnimeList staff preview error</PageMessage>}>
      <Show when={staff() ? staff().length : staffLoading()}>
        <div class="staff-preview">
          <SectionHeader subNavigation href={props.href} title="Staff" />
          <ol>
            <For each={staff()} fallback={<For each={props.type === "manga" ? props.authors : LOADERS}>{() => <li class="loader" />}</For>}>{({ person, positions }) => (
              <li>
                <A scoped href={malStaffUrl(person)}>
                  <img src={person.images?.jpg.image_url} alt="Staff profile" />
                  <div>
                    <p>{malPersonName(person.name)}</p>
                    <p class="line-clamp">{positions.join(", ")}</p>
                  </div>
                </A>
              </li>
            )}</For>
          </ol>
        </div>
      </Show>
    </ErrorBoundary>
  );
}

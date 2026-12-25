import { useParams } from "@solidjs/router";
import { useMediaInfo } from "@/state/providers.js";
import { queries } from "@/api/api.js";
import { MalStaffCard } from "@/components/Cards/Cards.scoped.jsx";
import { createEffect, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import "./MediaJikanStaffIndex.scoped.css";
import { createPageLoading } from "@/state/pageHeight";

export function MediaInfoStaffJikan() {
  const params = useParams();
  const { jikanData } = useMediaInfo();

  const [staffTime, startStaffTimer, stopStaffTimer] = createTimer();
  const [jikanStaffData, setStaffData] = createSignal(undefined, { equals: false });
  const [staffLoading, setStaffLoading] = createSignal(false);
  createPageLoading(() => staffLoading() && !jikanStaffData());
  const staffController = createCleanUpAbortController();
  let staffFetcher;
  createEffect(() => {
    const signal = staffController.abortAndRenew();

    staffFetcher = createJsonGetFetcher(queries.myAnimeListAnimeStaffById, { id: params.id }, signal);

    sendFetcher(staffFetcher, {
      name: "Jikan staffacters",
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
    <ErrorBoundary fallback="MAL staff page error">
      <Show when={jikanData()}>
        <Show when={jikanStaffData()}>
          <div>
            <p>{formatMSToString(staffTime())}</p>
            <ol class="cards">
              <For each={jikanStaffData().data.data}>{({ person, positions }) => (
                <MalStaffCard staff={person} positions={positions} />
              )}</For>
            </ol>
          </div>
        </Show>
      </Show>
    </ErrorBoundary>
  );
}

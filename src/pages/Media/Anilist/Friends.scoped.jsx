import { batch, createEffect, createMemo, createSignal, ErrorBoundary, For, on, Show, untrack } from "solid-js";
import { A, useParams } from "@solidjs/router";
import Status from "@/components/media/Status.jsx";
import Score from "@/components/media/Score.scoped";
import { EntryNotesButton } from "@/components/media/EntryNotesButton.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { LoginRequired } from "@/components/LoginRequired.scoped.jsx";
import { Intersection } from "@/components/utils/Intersection.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import { useMediaInfo } from "@/state/providers";
import { queries } from "@/api/api.js";
import { RepeatIcon } from "@/assets/icons.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { authUserData, token2 } from "@/state/globalState";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import "./Friends.scoped.css";
import { createPageLoading } from "@/state/pageHeight";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_COUNT = 8;
const PAGE_SIZE = 50;

export function FriendsPreview(props) {
  const params = useParams();
  const { anilistData, mediaListEntry } = useMediaInfo();
  const [friendsData, setFriendsData] = createSignal();
  const [friendsLoading, setFriendsLoading] = createSignal(false);
  createPageLoading(() => friendsLoading() && !friendsData());

  const mediaId = () => anilistData()?.data.data.Media.id ?? params.id;

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const id = mediaId();
    if (!id) return;
    const signal = controller.abortAndRenew();

    fetcher = createAnilistFetcher(queries.anilistGetFriendMediaScore, { id, page: 1, perPage: PREVIEW_COUNT }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist friends",
      onFetch: () => controller.disable(),
      onStart: () => setFriendsLoading(true),
      onStop: () => setFriendsLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setFriendsData(res.data.data.Page);
      }
    });
  });

  return (
    <ErrorBoundary fallback={<PageMessage>Friends error</PageMessage>}>
      <Show when={(friendsData()?.mediaList.length || mediaListEntry()) && anilistData() && authUserData()}>
        <section class="friends-preview">
          <SectionHeader subNavigation href={props.href} title="Friends" />
          <FriendList entries={friendsData()?.mediaList || []} />
        </section>
      </Show>
    </ErrorBoundary>
  );
}

export function MediaInfoFriends() {
  return (
    <Show when={token2()} fallback={<LoginRequired message="Log in with AniList to see the scores and progress of the users you follow." />}>
      <FriendsPage />
    </Show>
  );
}

function FriendsPage() {
  const params = useParams();
  const { anilistData } = useMediaInfo();
  const [requestedPage, setRequestedPage] = createSignal(1);
  const [friendsData, setFriendsData] = createSignal([], { equals: false });
  const [friendsLoading, setFriendsLoading] = createSignal(false);
  const [previewData, setPreviewData] = createSignal();
  createPageLoading(() => friendsLoading() && !friendsData()[requestedPage() - 1]);
  const controller = createCleanUpAbortController();

  const mediaId = () => anilistData()?.data.data.Media.id ?? Number(params.id);

  createEffect(on(mediaId, () => {
    controller.abortAndRenew();
    batch(() => {
      setFriendsData([]);
      setPreviewData(undefined);
      setRequestedPage(1);
    });
  }, { defer: true }));

  createEffect(on(mediaId, id => {
    if (!id) return;
    const fetcher = createAnilistFetcher(queries.anilistGetFriendMediaScore, { id, page: 1, perPage: PREVIEW_COUNT });
    sendAnilistFetcher(fetcher, {
      name: "Anilist friends",
      cacheOnly: true,
      setValue: res => {
        if (untrack(mediaId) === id) setPreviewData(res.data.data.Page);
      }
    });
  }));

  createEffect(on([mediaId, requestedPage], ([id, page]) => {
    if (!id) return;
    const signal = controller.abortAndRenew();
    const fetcher = createAnilistFetcher(queries.anilistGetFriendMediaScore, { id, page, perPage: PAGE_SIZE }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist friends page",
      onFetch: () => controller.disable(),
      onStart: () => setFriendsLoading(true),
      onStop: () => setFriendsLoading(false),
      setValue: res => {
        if (untrack(mediaId) !== id) return;
        setFriendsData(pages => {
          pages[page - 1] = res.data.data.Page;
          return pages;
        });
      }
    });
  }));

  const entries = createMemo(() => {
    if (!friendsData().length) return previewData()?.mediaList || [];
    const list = [];
    for (const page of friendsData()) {
      if (page) list.push(...page.mediaList);
    }
    return list;
  });

  const totalCount = () => (friendsData()[0] || previewData())?.pageInfo.total;
  const hasNextPage = () => friendsData().at(-1)?.pageInfo.hasNextPage && friendsData().length === requestedPage();

  return (
    <ErrorBoundary fallback={<PageMessage>Friends page error</PageMessage>}>
      <section class="friends-page">
        <div class="header">
          <h2>Friends</h2>
          <Show when={totalCount() != null}>
            <p class="count">{totalCount()} {totalCount() === 1 ? "friend" : "friends"}</p>
          </Show>
        </div>
        <Show when={entries().length || !friendsLoading()} fallback={<p class="empty">Loading friends</p>}>
          <Show when={entries().length || anilistData()?.data.data.Media.mediaListEntry} fallback={<p class="empty">None of the users you follow have this on their list.</p>}>
            <FriendList entries={entries()} />
          </Show>
        </Show>
        <Show when={hasNextPage()}>
          <Intersection onIntersection={() => setRequestedPage(page => page + 1)}>
            <p class="empty">Loading more friends</p>
          </Intersection>
        </Show>
      </section>
    </ErrorBoundary>
  );
}

function FriendList(props) {
  const { anilistData, mediaListEntry } = useMediaInfo();

  const ownEntry = createMemo(() => {
    if (!mediaListEntry() || !authUserData()) return null;
    return { ...mediaListEntry(), user: authUserData().data };
  });

  return (
    <ul class="friend-list">
      <Show when={ownEntry()}>
        <Friend friend={ownEntry()} media={anilistData()?.data.data.Media} own />
      </Show>
      <For each={props.entries}>{friend => (
        <Show when={friend.user.id !== authUserData()?.data.id}>
          <Friend friend={friend} media={anilistData()?.data.data.Media} />
        </Show>
      )}</For>
    </ul>
  );
}

function Friend(props) {
  return (
    <li classList={{ own: props.own }}>
      <A scoped class="friend" href={"/user/" + props.friend.user.name}>
        <img src={props.friend.user.avatar.large} alt="" />
        <span class="name">
          {props.friend.user.name}
          <Show when={props.own}>
            <span class="you">You</span>
          </Show>
        </span>
        <Status scoped class="status" friend={props.friend} media={props.media} type={props.media?.type} />
        <Show when={props.friend.notes}>
          <EntryNotesButton scoped class="notes" notes={props.friend.notes} title={props.friend.user.name + "'s notes"} />
        </Show>
        <Show when={props.friend.repeat}>
          <span class="repeat">
            {props.friend.repeat}
            <RepeatIcon scoped />
            <Tooltip placements={["bottom", "top"]}>Repeated {props.friend.repeat} {props.friend.repeat === 1 ? "time" : "times"}</Tooltip>
          </span>
        </Show>
        <Score scoped highlight class="score" format={props.friend.user.mediaListOptions.scoreFormat} score={props.friend.score} />
        <UserHoverCard user={props.friend.user} />
      </A>
    </li>
  );
}

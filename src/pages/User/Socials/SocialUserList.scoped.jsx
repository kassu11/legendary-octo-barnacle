import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { authUserData } from "@/state/globalState.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { SocialUserCard } from "./SocialUserCard.scoped.jsx";
import "./SocialUserList.scoped.css";
import { createPageLoading } from "@/state/pageHeight";

const PER_PAGE = 50;

// The users are sorted by name, so a fetched page replaces the cached users from its first user to its last user.
// Users that are no longer in that range have unfollowed, and users that moved are removed from their old position
function mergePage(users, pageUsers, { currentPage, perPage, hasNextPage }) {
  const positionStart = Math.min((currentPage - 1) * perPage, users.length);
  let start = currentPage === 1 ? 0 : users.findIndex(user => user.id === pageUsers[0]?.id);
  if (start === -1) start = positionStart;

  let end = hasNextPage ? users.findIndex(user => user.id === pageUsers.at(-1)?.id) + 1 : users.length;
  if (end <= start) end = Math.min(start + pageUsers.length, users.length);

  const pageIds = new Set(pageUsers.map(user => user.id));
  const merged = [];
  for (let i = 0; i < start; i++) {
    if (!pageIds.has(users[i].id)) merged.push(users[i]);
  }
  merged.push(...pageUsers);
  for (let i = end; i < users.length; i++) {
    if (!pageIds.has(users[i].id)) merged.push(users[i]);
  }
  return merged;
}

/**
 * Infinitely scrolling list of the users that a user follows, or of the followers of a user, cached as one pageless list
 *
 * @param {Object} props
 * @param {"following" | "followers"} props.type
 * @param {number} props.userId
 * @param {boolean} [props.fetchesDisabled] Show only the cached users
 */
export function SocialUserList(props) {
  const query = props.type === "following" ? queries.anilistGetUserFollowing : queries.anilistGetUserFollowers;
  const [pagelessCacheLoading, setPagelessCacheLoading] = createSignal(true);
  createPageLoading(pagelessCacheLoading);
  const [pagelessCacheData, setPagelessCacheData] = createSignal(undefined, { equals: false });
  const [loadingPage, setLoadingPage] = createSignal();
  const socialsController = createCleanUpAbortController();
  // Pages are refetched once on every visit, because follows change often and a page is only one request
  const freshPages = new Set();
  const visibleElements = new Set();
  let socialsFetcher, listEnd;

  const pagelessFetcher = createAnilistFetcher(query, { id: props.userId, page: "pageless" });
  getFetcherValueFromStorage(pagelessFetcher, null, { sessionCache: false }).then(data => {
    setPagelessCacheData(data || {
      data: { users: [], hasNextPage: true },
      name: "Anilist socials pageless",
      expires: new Date().setHours(24 * 365),
      modified: new Date().getTime(),
      cacheKey: pagelessFetcher.cacheKey,
    });
    setPagelessCacheLoading(false);
    fetchVisibleStalePage();
  });

  const users = () => pagelessCacheData()?.data.users ?? [];
  const hasNextPage = () => pagelessCacheData()?.data.hasNextPage ?? true;
  const canUnfollow = () => props.type === "following" && props.userId === authUserData()?.data.id;

  function fetchPage(page) {
    const signal = socialsController.abortAndRenew();
    const fetcher = socialsFetcher = createAnilistFetcher(query, { id: props.userId, page, perPage: PER_PAGE }, signal);
    let pageHandled = false;

    sendAnilistFetcher(fetcher, {
      name: "Anilist socials " + props.type,
      cache: null,
      onFetch: () => socialsController.disable(),
      onStart: () => setLoadingPage(page),
      onStop: () => {
        if (fetcher !== socialsFetcher) return;
        setLoadingPage(undefined);
        // Failed fetches aren't retried until the user scrolls, so a persistent error doesn't refetch the same page forever
        if (pageHandled) fetchVisibleStalePage();
      },
      setValue: res => {
        if (fetcher !== socialsFetcher) return;
        const pageData = res.data.data?.Page;
        if (!pageData) return;

        pageHandled = true;
        const { pageInfo } = pageData;
        freshPages.add(pageInfo.currentPage);

        const entry = pagelessCacheData();
        const merged = mergePage(entry.data.users, pageData[props.type], pageInfo);
        let nextPage = entry.data.hasNextPage;
        if (!pageInfo.hasNextPage) nextPage = false;
        else if (pageInfo.currentPage * pageInfo.perPage >= merged.length) nextPage = true;

        entry.data = { users: merged, hasNextPage: nextPage };
        entry.modified = new Date().getTime();
        setPagelessCacheData(entry);
        setFetcherValueToStorage(entry, { sessionCache: false });
      },
    });
  }

  // Fetches the first visible page that hasn't been fetched on this visit.
  // AniList can return short pages, so the list end points to the first page after the fetched pages
  const fetchVisibleStalePage = debounce(() => {
    if (props.fetchesDisabled || loadingPage() || pagelessCacheLoading()) return;

    let stalePage;
    for (const element of visibleElements) {
      let page = Number(element.dataset.page);
      if (element === listEnd) {
        while (freshPages.has(page)) page++;
      }
      if (!freshPages.has(page) && !(stalePage <= page)) stalePage = page;
    }

    if (stalePage) fetchPage(stalePage);
  }, 300);

  createEffect(() => {
    if (!props.fetchesDisabled) fetchVisibleStalePage();
  });

  const intersectionObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visibleElements.add(entry.target);
      else visibleElements.delete(entry.target);
    }
    fetchVisibleStalePage();
  }, { rootMargin: "400px" });
  onCleanup(() => intersectionObserver.disconnect());

  const observe = elem => {
    intersectionObserver.observe(elem);
    onCleanup(() => {
      intersectionObserver.unobserve(elem);
      visibleElements.delete(elem);
    });
  };

  const removeUser = id => {
    const entry = pagelessCacheData();
    entry.data = { ...entry.data, users: entry.data.users.filter(user => user.id !== id) };
    setPagelessCacheData(entry);
    setFetcherValueToStorage(entry, { sessionCache: false });
  };

  return (
    <div data-scope-root>
      <ol class="user-grid">
        <For each={users()}>{(user, index) => (
          <li ref={observe} data-page={Math.floor(index() / PER_PAGE) + 1}>
            <SocialUserCard user={user} unfollowButton={canUnfollow()} onUnfollow={() => removeUser(user.id)} />
          </li>
        )}</For>
      </ol>
      <Show when={!pagelessCacheLoading() && hasNextPage() && !props.fetchesDisabled}>
        <div class="list-end" data-page={Math.floor(users().length / PER_PAGE) + 1} ref={elem => {
          listEnd = elem;
          observe(elem);
        }}>
          <LoaderCircle>
            <Tooltip placements={["bottom", "top"]}>Loading users</Tooltip>
          </LoaderCircle>
        </div>
      </Show>
      <Show when={!pagelessCacheLoading() && !hasNextPage() && !users().length}>
        <p class="empty">
          <Show when={props.type === "following"} fallback="No followers yet.">Not following anyone yet.</Show>
        </p>
      </Show>
    </div>
  );
}

import { A, useLocation } from "@solidjs/router";
import { createEffect, createSignal, untrack } from "solid-js";
import { useUser } from "@/state/providers.js";
import { historyNavigation, scrollToSubNavigation } from "@/state/globalState.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import "./UserStatsIndex.scoped.css";

export function Stats(props) {
  const { user } = useUser();
  createEffect(()=> {
    document.title = `${user().name} stats - LOB`;
  });

  const location = useLocation();
  const [pageElement, setPageElement] = createSignal();

  // Opening the page shows it below the profile navigation and hides the main navigation. History navigation keeps the restored scroll position, but not above the page
  let scrolledPageKey;
  createEffect(() => {
    const target = pageElement();
    const pageKey = location.pathname;
    if (!target || scrolledPageKey === pageKey) return;
    scrolledPageKey = pageKey;
    const targetY = scrollYBelowNavigation(target);
    if (!untrack(historyNavigation)) scrollToSubNavigation(targetY);
    else if (window.scrollY < targetY) window.scrollTo(0, targetY);
  });

  return (
    <div ref={setPageElement} class="user-profile-stats-page">
      <nav aria-label="Statistics">
        <ol>
          <li>
            Anime stats
            <ol>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/anime/stats/overview"}>Overview</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/anime/stats/genres"}>Genres</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/anime/stats/tags"}>Tags</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/anime/stats/voice-actors"}>Voice actors</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/anime/stats/studios"}>Studios</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/anime/stats/staff"}>Staff</A>
              </li>
            </ol>
          </li>
          <li>
            Manga stats
            <ol>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/manga/stats/overview"}>Overview</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/manga/stats/genres"}>Genres</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/manga/stats/tags"}>Tags</A>
              </li>
              <li>
                <A scoped noScroll href={"/user/" + user().name + "/manga/stats/staff"}>Staff</A>
              </li>
            </ol>
          </li>
        </ol>
      </nav>
      <div class="content">
        {props.children}
      </div>
    </div>
  );
}

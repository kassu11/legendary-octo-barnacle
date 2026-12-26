import { createEffect, createSignal, onMount, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createHover, HoverPortal } from "@/hooks/createHover";
import { authUserData } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { formatTimeToDate, numberCommas } from "@/utils/formatUtils.js";
import { profileColors } from "@/constants/profileColors.js";
import { ImageLoader } from "@/components/media/ImageLoader.scoped";
import "./UserHoverCard.scoped.css";

const formatMeanScore = score => score ? score.toFixed(1) : "-";

/**
 * Hover card of an AniList user for the parent element.
 * The card fetches the profile details of the user when it opens, if the user object doesn't have them
 *
 * @example
 * <A href={"/user/" + user.name}>
 *   <img src={user.avatar.large} alt="" />
 *   <UserHoverCard user={user} />
 * </A>
 *
 * @param {Object} props
 * @param {Object} props.user Anilist user, at least the id, name and avatar. With only the name, the card opens when the user has been fetched
 */
export function UserHoverCard(props) {
  const hover = createHover({ placements: ["right-start", "right-end", "left-start", "left-end", "bottom", "top"], offset: 16, stopPropagation: true });
  const anchor = document.createTextNode("");
  onMount(() => hover.triggerRef(anchor.parentElement));

  const [userData, setUserData] = createSignal();
  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    if (!hover.isOpen() || props.user.statistics) return;
    const signal = controller.abortAndRenew();
    fetcher = createAnilistFetcher(queries.anilistUserHoverCard, props.user.id ? { id: props.user.id } : { name: props.user.name }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist user hover card",
      onFetch: () => controller.disable(),
      // The name can be from a text, so it isn't always a real user
      ...(!props.user.id && { onError: () => {} }),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setUserData(res.data.data.User);
      },
    });
  });

  const user = () => userData() && (!props.user.id || userData().id === props.user.id) ? userData() : props.user;
  const profileColor = () => profileColors[user().options?.profileColor] || user().options?.profileColor;
  const isViewer = () => user().id === authUserData()?.data.id;

  return (
    <>
      {anchor}
      <Show when={hover.isOpen() && user().avatar}>
        <HoverPortal>
          <div class="user-hover-card" style={{ "--user-profile-color": profileColor() }} ref={hover.floatingRef}>
            <ImageLoader scoped class="image-loader" waitBeforeFade={300} fadeIn src={user().bannerImage} />
            <div class="header">
              <img class="avatar" src={user().avatar.large} alt="" />
              <div class="identity">
                <p class="name">{user().name}</p>
                <Show when={user().createdAt}>
                  <p class="joined">Joined {formatTimeToDate(user().createdAt * 1000)}</p>
                </Show>
                <Show when={isViewer() || user().isFollower || user().isFollowing || user().donatorTier > 0}>
                  <ul class="badges">
                    <Show when={isViewer()}>
                      <li class="badge">You</li>
                    </Show>
                    <Show when={!isViewer() && user().isFollower}>
                      <li class="badge">Follows you</li>
                    </Show>
                    <Show when={!isViewer() && user().isFollowing}>
                      <li class="badge">Following</li>
                    </Show>
                    <Show when={user().donatorTier > 0}>
                      <li class="badge donator" classList={{ "tier-2": user().donatorTier === 2, "tier-3": user().donatorTier >= 3 }}>
                        {user().donatorBadge || "Donator"}
                      </li>
                    </Show>
                  </ul>
                </Show>
              </div>
            </div>
            <Show when={user().statistics}>
              <dl class="stats">
                <div class="stat">
                  <dt>Anime</dt>
                  <dd>{numberCommas(user().statistics.anime.count)}</dd>
                </div>
                <div class="stat">
                  <dt>Days watched</dt>
                  <dd>{(user().statistics.anime.minutesWatched / 60 / 24).toFixed(1)}</dd>
                </div>
                <div class="stat">
                  <dt>Anime mean</dt>
                  <dd>{formatMeanScore(user().statistics.anime.meanScore)}</dd>
                </div>
                <div class="stat">
                  <dt>Manga</dt>
                  <dd>{numberCommas(user().statistics.manga.count)}</dd>
                </div>
                <div class="stat">
                  <dt>Chapters read</dt>
                  <dd>{numberCommas(user().statistics.manga.chaptersRead)}</dd>
                </div>
                <div class="stat">
                  <dt>Manga mean</dt>
                  <dd>{formatMeanScore(user().statistics.manga.meanScore)}</dd>
                </div>
              </dl>
            </Show>
          </div>
        </HoverPortal>
      </Show>
    </>
  );
}

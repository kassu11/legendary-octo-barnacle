import { Link } from "@/components/ui/Link.scoped.jsx";
import { Button } from "@/components/ui/Button.scoped.jsx";
import { useParams } from "@solidjs/router";
import { createEffect, createRenderEffect, createSignal, Match, Show, Switch } from "solid-js";
import { formatTimeToDate } from "@/utils/formatUtils.js";
import { UserContext, useUser } from "@/state/providers.js";
import { UserNavigation } from "./UserNavigation.scoped.jsx";
import { UserUnavailable } from "./UserUnavailable.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./UserIndex.scoped.css";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { authUserData, logoutUser } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { addApplicationNotification } from "@/state/notifications.js";

export const profileColors = {
  blue: "oklch(0.72 0.14 235)",
  purple: "oklch(0.7 0.19 305)",
  pink: "oklch(0.78 0.14 350)",
  orange: "oklch(0.75 0.16 60)",
  red: "oklch(0.66 0.21 25)",
  green: "oklch(0.71 0.29 146.84)",
  gray: "oklch(0.7 0.04 255)",
};

export function User(props) {
  const params = useParams();

  const [userTime, startUserTimer, stopUserTimer] = createTimer();
  const [loading, setLoading] = createSignal(false);
  const [userData, setUserData] = createSignal(undefined, { equals: false });
  const [userError, setUserError] = createSignal();
  const userController = createCleanUpAbortController();
  let userFetcher;
  createRenderEffect(() => {
    const signal = userController.abortAndRenew();
    setUserError(undefined);

    userFetcher = createAnilistFetcher(queries.getUserByName, { name: params.name }, signal);

    sendAnilistFetcher(userFetcher, {
      name: "Anilist user info",
      alwaysUseQuickCache: true,
      onFetch: () => userController.disable(),
      onError: async (res, { fetcher: f }) => {
        if (!res || Error.isError(res) || f.cacheKey !== userFetcher.cacheKey) return;
        const { errors } = await res.json().catch(() => ({}));
        const error = errors?.[0];
        if (error?.message === "Invalid token") {
          addApplicationNotification({ type: "info", message: "Anilist authentication token has expired. Sign in again", duration: 10_000 });
          logoutUser();
        } else if (error?.status === 404 || res.status === 404) {
          setUserError({ reason: "not-found" });
        } else {
          setUserError({ reason: "error", message: `Status code ${error?.status || res.status}. ${error?.message || ""}` });
        }
      },
      onStart: time => {
        startUserTimer(time);
        setLoading(true);
      },
      onStop: time => {
        stopUserTimer(time);
        setLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === userFetcher.cacheKey) {
          setUserData(res);
          document.title = `${res.data.data.User.name} profile - LOB`;
        }
      }
    });
  });

  const following = (status) => {
    setUserData(res => {
      res.data.data.User.isFollowing = status;
      setFetcherValueToStorage(res);
      return res;
    });
  }

  return (
    <UserContext.Provider value={{ user: () => userData().data.data.User, following }}>
      <Switch>
        <Match when={userError()}>
          <UserUnavailable reason={userError().reason} message={userError().message} userName={params.name} />
        </Match>
        <Match when={userData() && (!loading() || userData().data.data.User.name === params.name)}>
          <Content time={userTime}>
            {props.children}
          </Content>
        </Match>
      </Switch>
    </UserContext.Provider>
  )
}

function Content(props) {
  const { user, following } = useUser();
  const [isFollowing, setIsFollowing] = createSignal(user().isFollowing);

  createEffect(() => {
    setIsFollowing(user().isFollowing);
  });

  return (
    <div class="user-page" style={{ "--user-profile-color": profileColors[user().options.profileColor] || user().options.profileColor }}>
      <div class="banner">
        <Show when={user().bannerImage}>
          <img src={user().bannerImage} alt="" />
        </Show>
      </div>
      <div class="profile">
        <img src={user().avatar.large} class="avatar" alt="Avatar" />
        <div class="heading">
          <h1>
            <Link external href={"https://anilist.co/user/" + user().name}>{user().name}</Link>
          </h1>
          <ul class="meta">
            <Show when={user().isFollower}>
              <li class="following-badge">Follows you</li>
            </Show>
            <Show when={user().createdAt}>
              <li>Joined {formatTimeToDate(user().createdAt * 1000)} ({Math.floor((new Date() - (user().createdAt * 1000)) / 1000 / 60 / 60 / 24)} days)</li>
            </Show>
            <li class="load-time">{formatMSToString(props.time())}</li>
            <Show when={user().donatorTier > 0}>
              <li class="donator-badge" classList={{ "tier-2": user().donatorTier === 2, "tier-3": user().donatorTier >= 3 }}>
                {user().donatorBadge || "Donator"}
                <Tooltip placements={["bottom", "top"]}>AniList donator, tier {user().donatorTier}</Tooltip>
              </li>
            </Show>
          </ul>
        </div>
        <Show when={user().id !== authUserData()?.data.id}>
          <div class="follow">
            <Button aria-pressed={isFollowing()} onClick={async () => {
              setIsFollowing(val => !val);
              const fetcher = createAnilistFetcher(queries.anilistToggleFollow, { id: user().id }, AbortSignal.timeout(30_000));
              const res = await fetcherToFetch(fetcher);
              if (res.status === 200) {
                const json = await res.json();
                following(json.data.ToggleFollow.isFollowing);
              } else {
                setIsFollowing(user().isFollowing);
              }
            }}>
              <Show when={isFollowing()} fallback="Follow">Following</Show>
            </Button>
          </div>
        </Show>
      </div>
      <div class="navigation">
        <div class="navigation-content">
          <UserNavigation userName={user().name} />
        </div>
      </div>
      <div class="view">
        {props.children}
      </div>
    </div>
  );
}

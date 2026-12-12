import { Link } from "@/components/ui/Link.scoped.jsx";
import { Button } from "@/components/ui/Button.scoped.jsx";
import { A, useParams } from "@solidjs/router";
import { createEffect, createRenderEffect, createSignal, Match, Show, Switch } from "solid-js";
import { formatTimeToDate } from "@/utils/formatUtils.js";
import { UserContext, useUser } from "@/state/providers.js";
import "./UserIndex.scoped.css";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { authUserData } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";

export function User(props) {
  const params = useParams();

  const [userTime, startUserTimer, stopUserTimer] = createTimer();
  const [loading, setLoading] = createSignal(false);
  const [userData, setUserData] = createSignal(undefined, { equals: false });
  const userController = createCleanUpAbortController();
  let userFetcher;
  createRenderEffect(() => {
    const signal = userController.abortAndRenew();

    userFetcher = createAnilistFetcher(queries.getUserByName, { name: params.name }, signal);

    sendAnilistFetcher(userFetcher, {
      name: "Anilist user info",
      alwaysUseQuickCache: true,
      onFetch: () => userController.disable(),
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
        <Match when={userData() && (!loading() || userData().data.data.User.name === params.name)}>
          <Content time={userTime}>
            {props.children}
          </Content>
        </Match>
        <Match when={userData()?.error}>
          <div>Error user not found</div>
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
    <div class="user-page" style={{"--user-color": user().options.profileColor}}>
      <div class="profile-banner-container">
        <Show when={user().bannerImage} fallback={<div class="banner"></div>}>
          <img src={user().bannerImage} class="banner" alt="Banner" />
        </Show>
        <div class="user-profile-container">
          <div>
            <p>{formatMSToString(props.time())}</p>
            <img src={user().avatar.large} class="profile" alt="Profile" />
          </div>
          <div class="content">
            <Show when={user().id !== authUserData()?.data.id}>
              <Button onClick={async () => {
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
            </Show>
            <h2>
              <Link external href={"https://anilist.co/user/" + user().name}>{user().name}</Link>
              <Show when={user().isFollower}>
                <span class="user-profile-following-badge">Follows you</span>
              </Show>
            </h2>
            <p>Joined {formatTimeToDate(user().createdAt * 1000)} ({Math.floor((new Date() - (user().createdAt * 1000)) / 1000 / 60 / 60 / 24)} days)</p>
          </div>
        </div>
      </div>
      <nav class="cp-profile-navigation">
        <ul>
          <li><A scoped end href="">Overview</A></li>
          <li><A scoped noScroll href="anime/list">Anime list</A></li>
          <li><A scoped noScroll href="manga/list">Manga list</A></li>
          <li><A scoped noScroll href="anime/sequels">Sequels</A></li>
          <li><A scoped href="favourites">Favourites</A></li>
          <li><A scoped href="anime/stats/overview">Stats</A></li>
          <li><A scoped href="socials">Socials</A></li>
        </ul>
      </nav>
      {props.children}
    </div>
  );
}

import { Link } from "@/components/ui/Link.scoped.jsx";
import { useLocation, useMatch, useParams, useResolvedPath } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, Match, on, Show, Switch } from "solid-js";
import { formatTimeToDate } from "@/utils/formatUtils.js";
import { UserContext, useUser } from "@/state/providers.js";
import { UserNavigation } from "./UserNavigation.scoped.jsx";
import { PreviousNames } from "./PreviousNames.scoped.jsx";
import { ProfileSwitcher } from "./ProfileSwitcher.scoped.jsx";
import { UserUnavailable } from "./UserUnavailable.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./UserIndex.scoped.css";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { authUserData, logoutUser, setVisitedProfiles, token2 } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { profileColors } from "@/constants/profileColors.js";
import { createQuickSwitch } from "@/hooks/createQuickSwitch.js";
import { UserCheckIcon, UserPlusIcon } from "@/assets/icons.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { createSubNavigationScroll } from "@/hooks/createSubNavigationScroll";
import { setPageTitle } from "@/utils/setPageTitle";

// Translate moves fixed elements with their ancestor, so these and their ancestors don't slide
const fixedElementsSelector = ".bottom-bar, dialog, .edit-mode-bar";

export function User(props) {
  const params = useParams();

  const [loading, setLoading] = createSignal(false);
  const [userData, setUserData] = createSignal(undefined, { equals: false });
  const [userError, setUserError] = createSignal();
  const isOtherProfile = () => userData()?.data.data.User.name.toLowerCase() !== params.name.toLowerCase();
  createPageLoading(() => loading() && isOtherProfile());
  const userController = createCleanUpAbortController();
  let userFetcher;
  createRenderEffect(() => {
    const signal = userController.abortAndRenew();
    setUserError(undefined);

    userFetcher = createAnilistFetcher(queries.getUserByName, { name: params.name }, signal);

    sendAnilistFetcher(userFetcher, {
      name: "Anilist user info",
      onFetch: () => userController.disable(),
      onError: async (res, { fetcher: f }) => {
        if (f.cacheKey !== userFetcher.cacheKey || f[1].signal.abandoned) return;
        if (!res || Error.isError(res)) {
          if (isOtherProfile()) setUserError({ reason: "error", message: navigator.onLine ? "The request failed." : "You are offline." });
          return;
        }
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
      onStart: () => setLoading(true),
      onStop: () => setLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === userFetcher.cacheKey) {
          setUserData(res);
          const { id, name, avatar, options } = res.data.data.User;
          const profile = { id, name, avatar: avatar.large, color: profileColors[options.profileColor] || options.profileColor };
          setVisitedProfiles(profiles => {
            const index = profiles.findIndex(visited => visited.id === id);
            return index === -1 ? [...profiles, profile] : profiles.with(index, profile);
          });
        }
      }
    });
  });

  // The tabs set the title when the profile is shown
  createEffect(() => {
    if (userError() || isOtherProfile()) setPageTitle(`${params.name} - LOB`);
  });

  const location = useLocation();
  const subPath = () => location.pathname.slice(__BASE__.length).split("/").slice(3).join("/");
  const shownSubPath = createMemo(previous => userData() && isOtherProfile() ? previous : subPath());
  // The overview and stats of two profiles can be compared, so they stay rendered and keep the scroll position when the profile changes
  const overviewMatch = useMatch(useResolvedPath(() => "/user/:name"));
  const statsMatch = useMatch(useResolvedPath(() => "/user/:name/:type/stats/:page"));
  const isComparableTab = () => !!overviewMatch() || !!statsMatch();
  const keepsPreviousProfile = () => isComparableTab() && subPath() === shownSubPath();

  const following = (status) => {
    setUserData(res => {
      res.data.data.User.isFollowing = status;
      setFetcherValueToStorage(res);
      return res;
    });
  }

  return (
    <UserContext.Provider value={{ user: () => userData().data.data.User, userModified: () => userData().modified, following }}>
      <Switch>
        <Match when={userError()}>
          <UserUnavailable reason={userError().reason} message={userError().message} userName={params.name} />
        </Match>
        <Match when={userData() && (!loading() || !isOtherProfile() || keepsPreviousProfile())}>
          <Content>
            {props.children}
          </Content>
        </Match>
      </Switch>
      <ProfileSwitcher userName={params.name} keepScroll={isComparableTab()} />
    </UserContext.Provider>
  )
}

function Content(props) {
  const params = useParams();
  const { user, following } = useUser();
  const [isFollowing, setIsFollowing] = createSignal(user().isFollowing);
  const [followLoading, setFollowLoading] = createSignal(false);
  const [followToggled, setFollowToggled] = createSignal(false);

  createEffect(() => {
    setIsFollowing(user().isFollowing);
  });

  createEffect(on(() => user().id, () => setFollowToggled(false), { defer: true }));

  const toggleFollow = async () => {
    setFollowLoading(true);
    setFollowToggled(true);
    setIsFollowing(value => !value);
    const fetcher = createAnilistFetcher(queries.anilistToggleFollow, { id: user().id }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher).catch(() => undefined);
    if (res?.status === 200) {
      const json = await res.json();
      following(json.data.ToggleFollow.isFollowing);
    } else {
      setIsFollowing(user().isFollowing);
      addApplicationNotification({ type: "error", message: `Failed to ${user().isFollowing ? "unfollow" : "follow"} ${user().name}`, duration: 10_000 });
    }
    setFollowLoading(false);
  };

  let navigationElement;
  const overviewMatch = useMatch(useResolvedPath(() => "/user/" + params.name));
  createSubNavigationScroll(() => navigationElement, () => !!overviewMatch());
  let viewElement;
  const subPageSwitch = createQuickSwitch({
    keyboard: true,
    slideElements: () => {
      const elements = [];
      const collectSlidableChildren = parent => {
        for (const child of parent.children) {
          if (child.matches(fixedElementsSelector)) continue;
          if (child.querySelector(fixedElementsSelector)) collectSlidableChildren(child);
          else elements.push(child);
        }
      };
      collectSlidableChildren(viewElement);
      return elements;
    },
    target: direction => {
      const links = [...navigationElement.querySelectorAll("a")];
      const selectedIndex = links.findIndex(link => link.matches(".active, .selected"));
      const targetLink = selectedIndex === -1 ? undefined : links[selectedIndex + direction];
      return targetLink && (() => targetLink.click());
    },
  });

  return (
    <div
      class="user-page"
      classList={{ outdated: user().name.toLowerCase() !== params.name.toLowerCase() }}
      style={{ "--user-profile-color": profileColors[user().options.profileColor] || user().options.profileColor }}
      onTouchStart={subPageSwitch.onTouchStart}
      onTouchEnd={subPageSwitch.onTouchEnd}
      onTouchCancel={subPageSwitch.onTouchCancel}
    >
      <div class="banner">
        <Show when={user().bannerImage}>
          <img src={user().bannerImage} alt="" />
        </Show>
      </div>
      <div class="profile">
        <img src={user().avatar.large} class="avatar" alt="Avatar" />
        <div class="heading">
          <div class="name">
            <h1>
              <Link external href={"https://anilist.co/user/" + user().name}>{user().name}</Link>
            </h1>
            <Show when={user().previousNames?.length}>
              <PreviousNames names={user().previousNames} />
            </Show>
          </div>
          <ul class="meta">
            <Show when={user().isFollower}>
              <li class="following-badge">Follows you</li>
            </Show>
            <Show when={user().createdAt}>
              <li>Joined {formatTimeToDate(user().createdAt * 1000)} ({Math.floor((new Date() - (user().createdAt * 1000)) / 1000 / 60 / 60 / 24)} days)</li>
            </Show>
            <Show when={user().donatorTier > 0}>
              <li class="donator-badge" classList={{ "tier-2": user().donatorTier === 2, "tier-3": user().donatorTier >= 3 }}>
                {user().donatorBadge || "Donator"}
                <Tooltip placements={["bottom", "top"]}>AniList donator, tier {user().donatorTier}</Tooltip>
              </li>
            </Show>
          </ul>
        </div>
        <Show when={token2() && user().id !== authUserData()?.data.id}>
          <button
            class="follow"
            classList={{ following: isFollowing(), toggled: followToggled() }}
            aria-pressed={isFollowing()}
            aria-busy={followLoading()}
            disabled={followLoading()}
            onClick={toggleFollow}
          >
            <Show when={isFollowing()} fallback={<UserPlusIcon scoped class="icon" />}>
              <UserCheckIcon scoped class="icon" />
            </Show>
            <span class="label">
              <Show when={isFollowing()} fallback="Follow">Following</Show>
            </span>
          </button>
        </Show>
      </div>
      <div class="navigation" ref={elem => navigationElement = elem}>
        <div class="navigation-content">
          <UserNavigation userName={params.name} />
        </div>
      </div>
      <div class="view" ref={elem => viewElement = elem}>
        {props.children}
      </div>
    </div>
  );
}

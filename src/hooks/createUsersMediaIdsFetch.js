import { batch, createEffect, createSignal } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { setCachedUserInfos, setUsersMediaIds, usersMediaIds } from "@/state/globalState.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";

const notFoundUserNames = new Set();

/**
 * Fetches the anime and manga ids of the users that aren't in usersMediaIds yet, one user at a time.
 * Entries that the users only plan to watch or read aren't included
 * @param {() => string[]} userNames
 * @param {(userName: string) => void} onUserNotFound Gets the lowercase name of a user that AniList didn't find
 */
export function createUsersMediaIdsFetch(userNames, onUserNotFound) {
  const [searchUser, setSearchUser] = createSignal(undefined);
  const controller = createCleanUpAbortController();

  createEffect(() => {
    if (searchUser()) return;

    const data = usersMediaIds();
    for (let name of userNames()) {
      name = name.toLowerCase();
      if (!name || data[name]) continue;
      if (notFoundUserNames.has(name)) onUserNotFound(name);
      else return setSearchUser(name);
    }
  });

  createEffect(() => {
    const signal = controller.abortAndRenew();
    const userName = searchUser();
    if (!userName) return;

    const fetcher = createAnilistFetcher(queries.anilistAllUserMediaIds, { userName, statusNotIn: ["PLANNING"] }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Anilist All User Media IDs",
      sessionCache: false,
      onFetch: () => controller.disable(),
      // TODO: Change erros better
      onError: async res => {
        if (!res) return;
        if (Error.isError(res)) {
          console.error(res);
          return;
        }
        try {
          const { errors } = await res.json();
          for (const { message, status } of errors) {
            if (status === 404 && message === "User not found") {
              addApplicationNotification({ type: "info", message: `Anilist did not find a valid user with a name: "${userName}".`, duration: 10_000 });
              notFoundUserNames.add(userName);
              batch(() => {
                onUserNotFound(userName);
                setSearchUser(undefined);
              });
              return;
            }
          }
        } catch (err) {
          console.error(err);
          addApplicationNotification({ type: "error", message: `Anilist errored with a status code: ${res.status || "404"}.`, duration: 10_000 });
        }
      },
      setValue: res => {
        controller.disable();

        const entries = res.data.data;
        const name = entries.anime.user.name || entries.manga.user.name;
        const avatar = entries.anime.user.avatar.medium || entries.manga.user.avatar.medium;
        const id = entries.anime.user.id || entries.manga.user.id;
        const result = {
          name, avatar, id,
          anime: new Set(entries.anime.lists.flatMap(list => list.entries.map(entry => entry.mediaId))),
          manga: new Set(entries.manga.lists.flatMap(list => list.entries.map(entry => entry.mediaId))),
        };

        if (name !== userName) {
          const alternativeCacheKey = createAnilistFetcher(queries.anilistAllUserMediaIds, { userName: name, statusNotIn: ["PLANNING"] }, signal).cacheKey;
          setFetcherValueToStorage({ ...res, cacheKey: alternativeCacheKey }, { sessionCache: false });
        }

        batch(() => {
          setUsersMediaIds(obj => {
            obj[userName] = result;
            return obj;
          });

          setCachedUserInfos(obj => {
            obj[id] = { name, avatar };
            return obj;
          });

          setSearchUser(undefined);
        });
      }
    });
  });
}

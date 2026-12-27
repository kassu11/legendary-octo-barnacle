import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils.js";
import "./FavouriteToggleOld.scoped.css";
import { compactNumber } from "@/utils/formatUtils.js";
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import { Match, Show, Switch, untrack } from "solid-js";
import { AnilistIcon, HeartIcon, MyAnimeListIcon } from "@/assets/icons.jsx";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { token2 } from "@/state/globalState.js";
import { addApplicationNotification } from "@/state/notifications";

/**
 * @deprecated Old favourite toggle, kept as is for the pages that still use it. Use FavouriteToggle in new code.
 */
export function FavouriteToggleOld(props) {
  let localChecked = null;
  const triggerLikeToggle = leadingAndTrailingDebounce(async (variables, checked) => {
    if (checked !== localChecked) {
      const fetcher = createAnilistFetcher(queries.anilistMutateToggleFavourite, variables, AbortSignal.timeout(30_000));
      const res = await fetcherToFetch(fetcher);
      if (res.status === 200) {
        props.mutateCache(checked, variables);
      } else {
        if (checked) addApplicationNotification({ type: "error", message: "Adding to favourites has failed", duration: 30_000 });
        else addApplicationNotification({ type: "error", message: "Removing from favourites has failed", duration: 30_000 });
      }
    }
    localChecked = checked
  }, 500);

  const disabled = () => !token2() || !props.idType || !props.onChange || !props.variableId || !props.mutateCache || !props.idType;

  return (
    <label class="cp-toggle-favourite-button" classList={{ disabled: disabled() }}>
      <input disabled={disabled()} type="checkbox" id="favourite-toggle" name="favourite-toggle" checked={props.checked} onChange={(e) => {
        if (untrack(disabled)) {
          return;
        }
        const type = props.idType;
        asserts.assertTruthy(type === "MANGA" || type === "ANIME" || type === "STAFF" || type === "CHARACTER" || type === "STUDIO" , "Missing idType");

        props.onChange(e.target.checked);
        triggerLikeToggle({[props.idType]: props.variableId}, e.target.checked);
      }}/>
      <HeartIcon scoped class="svg-heart" />
      <Scores />
    </label>
  );

  function Scores() {
    const jikan = () => "jikanValue" in props || props.jikanLoading;
    const anilist = () => "anilistValue" in props || props.anilistLoading;

    return (
      <Show when={jikan() || anilist()}>
        <div class="scores">
          <Show when={anilist()}>
            <div class="score">
              <span class="visually-hidden">Anilist favourites: </span>
              <AnilistIcon scoped />
              <Switch>
                <Match when={props.anilistLoading}>...</Match>
                <Match when={props.anilistValue != null}>{compactNumber(props.anilistValue)}</Match>
                <Match when={props.anilistValue == null}>N/A</Match>
              </Switch>
            </div>
          </Show>
          <Show when={jikan()}>
            <div class="score">
              <span class="visually-hidden">MyAnimeList favourites: </span>
              <MyAnimeListIcon scoped />
              <Switch>
                <Match when={props.jikanLoading}>...</Match>
                <Match when={props.jikanValue != null}>{compactNumber(props.jikanValue)}</Match>
                <Match when={props.jikanValue == null}>N/A</Match>
              </Switch>
            </div>
          </Show>
        </div>
      </Show>
    );
  }
}

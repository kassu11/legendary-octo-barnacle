import { Show, splitProps } from "solid-js";
import { useUser } from "@/state/providers.js";
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";
import { authUserData } from "@/state/globalState.js";
import { TrashIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./DeleteFavourite.scoped.css";

const MUTATION_VARIABLE_BY_TYPE = {
  anime: "ANIME",
  manga: "MANGA",
  characters: "CHARACTER",
  staff: "STAFF",
  studios: "STUDIO",
};

export function DeleteFavourite(props) {
  const [local, scoping] = splitProps(props, ["onClick", "onFail", "mutate", "type", "id", "class"]);
  const { user } = useUser();
  asserts.assertTruthy(local.onClick, "onClick is missing");
  asserts.assertTruthy(local.mutate, "mutate is missing");
  asserts.assertTruthy(MUTATION_VARIABLE_BY_TYPE[local.type], "type is not a favourite type");

  const deleteFavourite = async e => {
    e.preventDefault();
    local.onClick();

    const fetcher = createAnilistFetcher(queries.anilistMutateToggleFavourite, { [MUTATION_VARIABLE_BY_TYPE[local.type]]: local.id }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res.status === 200) {
      local.mutate();
    } else {
      local.onFail?.();
      addApplicationNotification({ type: "error", message: "Removing from favourites has failed", duration: 30_000 });
    }
  };

  return (
    <Show when={user().id === authUserData()?.data.id}>
      <button {...scoping} data-scope-root classList={{ "delete-favourite": !local.class, [local.class]: !!local.class }} aria-label="Remove from favourites" onClick={deleteFavourite}>
        <TrashIcon scoped />
        <Tooltip placements={["top", "bottom"]}>Remove from favourites</Tooltip>
      </button>
    </Show>
  );
}

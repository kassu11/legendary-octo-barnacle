import { batch, Show, splitProps } from "solid-js";
import "./MediaQuickActions.scoped.css";
import { CalendarIcon, CheckIcon, EditIcon, PlayIcon, RepeatIcon } from "@/assets/icons.jsx";
import { useEditMediaEntries, useResponsive } from "@/state/providers";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { addApplicationNotification } from "@/state/notifications";
import { storeGlobalEditedMedia, token2 } from "@/state/globalState";
import { createHover } from "@/hooks/createHover";
import { Tooltip } from "@/components/Tooltip.scoped";

/**
 * @param {Object} props
 * @param {Object} props.media Anilist media
 * @param {Object} [props.mediaListEntry] Users list entry, used as the editors default values
 * @param {string} [props.status] Users current list status
 * @param {boolean} [props.fetchListEntry] Fetches the viewers list entry before the media is set to completed. Required when mediaListEntry can be missing or has only some of the fields, because the start date would be replaced with today
 * @param {Function} [props.afterMutation] Called with the saved list entry after the media has been edited
 * @param {Function} [props.afterDelete] Called after the list entry has been deleted
 * @param {boolean} [props.horizontal] Lay the buttons out in a row that expands to the left, instead of a column that expands upwards
 */
export function MediaQuickActions(props) {
  const [local, scoping] = splitProps(props, ["media", "mediaListEntry", "status", "fetchListEntry", "afterMutation", "afterDelete", "horizontal", "class"]);
  const { openEditor } = useEditMediaEntries();

  const handleClick = status => async e => {
    e.preventDefault();

    const variables = { mediaId: local.media.id, status };
    let listEntry = local.mediaListEntry;
    if (status === "COMPLETED" && local.fetchListEntry) {
      const entryRes = await fetcherToFetch(createAnilistFetcher(queries.mediaListEntry, { mediaId: variables.mediaId }, AbortSignal.timeout(30_000)));
      const entryJson = entryRes?.status === 200 ? await entryRes.json() : undefined;
      if (!entryJson?.data?.Media) {
        addApplicationNotification({ type: "error", message: "Failed to update media status", duration: 30_000 });
        return;
      }
      listEntry = entryJson.data.Media.mediaListEntry;
    }

    if (status === "COMPLETED" && !listEntry?.startedAt?.year) {
      const today = new Date();
      variables.startedAt = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
    }

    const fetcher = createAnilistFetcher(queries.anilistMutateMedia, variables, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res.status === 200) {
      const json = await res.json();
      const entry = json.data.SaveMediaListEntry;
      batch(() => {
        storeGlobalEditedMedia(entry.mediaId, entry);
        local.afterMutation?.(entry);
      });
    } else {
      addApplicationNotification({ type: "error", message: "Failed to update media status", duration: 30_000 });
    }
  };

  const { isTouch } = useResponsive();
  const hover = createHover({ keepOpenOnClick: true, touchMenu: true });
  // Touch devices show the quick actions only after a long press on the card, so all of them show at once
  const expanded = () => hover.isOpen() || isTouch();
  // Tooltips on the sides would cover the neighbouring buttons in a row
  const tooltipPlacements = () => local.horizontal ? ["top", "bottom"] : ["left", "right", "bottom"];

  return (
    <Show when={token2()}>
      <div {...scoping} data-scope-root data-status={local.status} classList={{ "media-quick-actions": !local.class, [local.class]: !!local.class, horizontal: local.horizontal, open: expanded() }} ref={hover.triggerRef}>

        <QuickActionButton label="Edit media" placements={tooltipPlacements()} onClick={e => {
          e.preventDefault();
          openEditor({ ...local.media, mediaListEntry: local.mediaListEntry }, {
            mutateMedia: local.afterMutation,
            deleteMedia: local.afterDelete,
          });
        }}>
          <EditIcon scoped />
        </QuickActionButton>

        <Show when={expanded()}>

          <QuickActionButton active={local.status === "PLANNING"} onClick={handleClick("PLANNING")} placements={tooltipPlacements()} label="Set to planning">
            <CalendarIcon scoped />
          </QuickActionButton>

          <QuickActionButton active={local.status === "CURRENT"} onClick={handleClick("CURRENT")} placements={tooltipPlacements()} label={"Set to " + (local.media.type === "ANIME" ? "watching" : "reading")}>
            <PlayIcon scoped />
          </QuickActionButton>

          <QuickActionButton active={local.status === "COMPLETED"} onClick={handleClick("COMPLETED")} placements={tooltipPlacements()} label="Set to completed">
            <CheckIcon scoped />
          </QuickActionButton>

          <QuickActionButton active={local.status === "REPEATING"} onClick={handleClick("REPEATING")} placements={tooltipPlacements()} label={"Set to " + (local.media.type === "ANIME" ? "rewatching" : "rereading")}>
            <RepeatIcon scoped />
          </QuickActionButton>

        </Show>

      </div>
    </Show>
  );
}

function QuickActionButton(props) {
  return (
    <button class="action-button" classList={{ active: props.active }} onClick={props.onClick}>
      {props.children}
      <Tooltip placements={props.placements} offset={16}>{props.label}</Tooltip>
    </button>
  );
}

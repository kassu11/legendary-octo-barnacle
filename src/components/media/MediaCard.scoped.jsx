import { A } from "@solidjs/router";
import { createEffect, createMemo, createSignal, on, Show, splitProps } from "solid-js";
import { urlUtils } from "@/utils/utils";
import { malMediaUrl } from "@/utils/malUtils";
import "./MediaCard.scoped.css";
import { ImageLoader } from "./ImageLoader.scoped";
import { globalEdits, mediaEditNewerThan, setMediaPageAnilistData, setMediaPageMalPreload } from "@/state/globalState";
import { createHover, HoverPortal } from "@/hooks/createHover";
import { MediaHoverCard } from "./MediaHoverCard.scoped";
import { MediaQuickActions } from "./MediaQuickActions.scoped";
import { MediaStatusIcon } from "./MediaStatusIcon.scoped";
import { MediaBadges } from "./MediaBadges.scoped";
import { MediaCardFooter } from "./MediaCardFooter.scoped";
import { MediaCardCharacterRole } from "./MediaCardCharacterRole.scoped";
import { MediaCardStaffRole } from "./MediaCardStaffRole.scoped";
import { MediaCardRecommendationRating } from "./MediaCardRecommendationRating.scoped";
import { MediaCardRelationType } from "./MediaCardRelationType.scoped";
import { CheckIcon } from "@/assets/icons.jsx";

/**
 * Base media cover card. Every extra feature is opt-in and off by default.
 *
 * @param {Object} props
 * @param {Object} [props.media] Anilist media, card renders as an empty skeleton without it
 * @param {Object} [props.mediaListEntry] List entry to show, overrides the session edits and media.mediaListEntry
 * @param {number} props.modified Time when the response with the media was received (fetcher res.modified). Session edits from before the last reload only apply when they are newer. Required with media, unless ignoreGlobalEdits is set
 * @param {boolean} [props.loading] Grays out the card while new data is being fetched
 * @param {number} [props.rank] Rank badge shown in the top left corner
 * @param {boolean} [props.cardZoomIn] Zoom in animation when the card is mounted (not reactive)
 * @param {boolean} [props.coverFadeIn] Fade in the cover image when it has loaded
 * @param {boolean} [props.showScore] Global average score badge in the top right corner
 * @param {boolean} [props.showScoreDelta] Badge in the top right corner with the difference between the users score and the global average score
 * @param {boolean} [props.showStatus] Users list status icon next to the title
 * @param {boolean} [props.ignoreGlobalEdits] Shows mediaListEntry as given, without the session edits. For lists that already include the edits
 * @param {boolean} [props.quickActions] Edit and list status buttons when hovering the card
 * @param {boolean} [props.fetchListEntry] Quick actions fetch the viewers list entry before setting the media to completed. Required when the list entry of the media can be missing or has only some of the fields
 * @param {boolean} [props.otherUsersEntry] mediaListEntry belongs to another user, so the quick actions edit the viewers own entry instead
 * @param {boolean} [props.showFooter] Users list progress and score at the bottom of the cover
 * @param {boolean} [props.hideFooterScore] Leaves the users score out of the footer, showing only the progress
 * @param {boolean} [props.footerTotal] Footer shows the episode, chapter or volume count of the media instead of the users progress
 * @param {string} [props.scoreFormat] Score format of the list entry, used by the footer, advanced scores and score delta, defaults to POINT_10_DECIMAL
 * @param {boolean} [props.progressIncrement] Footer progress becomes a button that increases it by one
 * @param {boolean} [props.showAdvancedScores] Users advanced scores badge, shown only when the entry has them
 * @param {Function} [props.afterProgressMutation] Called with the saved list entry after the progress has been increased through the footer
 * @param {Function} [props.onProgressIncrement] Called right when the progress is increased through the footer, before it is saved
 * @param {Function} [props.afterMutation] Called with the saved list entry after the media has been edited through the quick actions
 * @param {Function} [props.afterDelete] Called after the list entry has been deleted through the quick actions
 * @param {boolean} [props.showEpisodesBehind] Red segment for each aired episode of an airing anime the user hasn't watched yet at the bottom of the cover (hidden above 18 episodes), and the count in the hover card
 * @param {boolean} [props.hoverCard] Media info popup when hovering the card
 * @param {Function} [props.onHoverOpen] Called when the hover card or the quick actions open, e.g. to fetch the full media for them
 * @param {boolean} [props.showDates] Users start and completion dates at the bottom of the hover card
 * @param {boolean} [props.showAdult] 18+ badge for adult media
 * @param {boolean} [props.showRepeats] Users rewatch / reread count badge
 * @param {boolean} [props.showNotes] Users notes badge
 * @param {boolean} [props.showHaltedStatus] Hiatus or cancelled release status badge
 * @param {Object} [props.characterRole] Character media edge, shows the role and voice actors at the bottom of the cover
 * @param {string[]} [props.voiceActorLanguages] Languages of the voice actors shown with the character role
 * @param {Object} [props.staffRole] Roles of a staff member in the media, shows the voiced characters and staff roles at the bottom of the cover
 * @param {Object} [props.recommendation] Anilist recommendation node, shows its rating with like and dislike buttons at the bottom of the cover
 * @param {number} [props.recommendationMediaId] Id of the media the recommendation was made for, use with recommendation. Without it the rating has no buttons
 * @param {Function} [props.afterRecommendationRating] Called with the saved recommendation after it has been rated
 * @param {string} [props.relationType] Anilist relation type of the media, shown at the bottom of the cover
 * @param {boolean} [props.malLinks] Links go to the MyAnimeList pages. For media made with malMediaToAnilist
 * @param {boolean} [props.hideTitle] Title is only read by screen readers, for small covers next to other content. The cover still links to the media
 * @param {boolean} [props.selectable] Card is clicked as a whole for selecting it, links and quick actions are disabled
 * @param {boolean} [props.selected] Use with selectable
 */
export function MediaCard(props) {
  const [badges, local, scoping] = splitProps(props, ["showAdult", "showRepeats", "showNotes", "showAdvancedScores", "showHaltedStatus"], ["media", "mediaListEntry", "modified", "coverFadeIn", "loading", "cardZoomIn", "rank", "showScore", "showScoreDelta", "showStatus", "showFooter", "hideFooterScore", "footerTotal", "scoreFormat", "progressIncrement", "afterProgressMutation", "onProgressIncrement", "ignoreGlobalEdits", "showEpisodesBehind", "quickActions", "fetchListEntry", "otherUsersEntry", "afterMutation", "afterDelete", "hoverCard", "onHoverOpen", "showDates", "characterRole", "voiceActorLanguages", "staffRole", "recommendation", "recommendationMediaId", "afterRecommendationRating", "relationType", "malLinks", "hideTitle", "selectable", "selected", "children", "class"]);

  // We don't want these to be reactive, because if they switch between animation, the animation will stop
  const { cardZoomIn } = local;

  const mediaHref = () => local.malLinks ? malMediaUrl(local.media) : urlUtils.anilistMediaUrl(local.media);

  const handleClick = () => {
    if (local.malLinks) setMediaPageMalPreload(local.media);
    else setMediaPageAnilistData({ data: { data: { Media: local.media } } });
  };

  // A given entry can belong to another user, so session edits only override it when they are for the same entry
  const mediaListEntry = createMemo(() => {
    if (local.ignoreGlobalEdits) {
      return local.mediaListEntry;
    }

    const entry = mediaEditNewerThan(local.media?.id, local.modified);
    if (local.mediaListEntry !== undefined) {
      if (entry && entry.id === local.mediaListEntry?.id) {
        return { ...local.mediaListEntry, ...entry };
      }

      return local.mediaListEntry;
    }

    if (entry === undefined) {
      return local.media?.mediaListEntry;
    }

    return entry;
  });

  const status = createMemo(() => {
    if (!local.showStatus) {
      return undefined;
    }

    return mediaListEntry()?.status;
  });

  // Quick actions always edit the viewers own entry, which is only known when it has been edited during this session
  const quickActionsEntry = createMemo(() => {
    if (!local.otherUsersEntry) {
      return mediaListEntry();
    }

    return globalEdits.media[local.media?.id]?.data;
  });

  // Plain accessors instead of inline ternaries, because the compiler wraps prop ternaries in a memo,
  // which would be created without an owner when the callbacks are read inside event handlers
  const quickActionsAfterMutation = () => local.otherUsersEntry ? undefined : local.afterMutation;
  const quickActionsAfterDelete = () => local.otherUsersEntry ? undefined : local.afterDelete;

  // Footer increments update this right away, before the saved entry comes back
  const [progress, setProgress] = createSignal(mediaListEntry()?.progress);
  createEffect(on(mediaListEntry, entry => setProgress(entry?.progress), { defer: true }));

  const episodesBehind = createMemo(() => {
    const nextEpisode = local.media?.nextAiringEpisode?.episode;
    if (!local.showEpisodesBehind || !nextEpisode || progress() == null) {
      return 0;
    }

    return Math.max(nextEpisode - 1 - progress(), 0);
  });

  // Hover tracking polls every frame, so only create it when something uses it
  const hover = (local.hoverCard || local.quickActions) && createHover({ placements: ["right-start", "right-end", "left-start", "left-end", "bottom", "top"], offset: 25, alignOffset: 25, keepOpenOnClick: true });
  if (hover) createEffect(on(hover.isOpen, open => open && local.onHoverOpen?.()));

  return (
    <div {...scoping} data-scope-root ref={hover?.triggerRef} classList={{ "media-card": !local.class, [local.class]: !!local.class, "zoom-in": cardZoomIn, "loading": local.loading, "hide-title": local.hideTitle, "selectable": local.selectable, "selected": local.selected }} style={{ "--media-background-color": local.media?.coverImage?.color }}>
      <Show when={local.media}>
        <div class="title-container">
          <A scoped class="title line-clamp" href={mediaHref()} data-status={status()} onClick={handleClick}>
            <span class="text">
              <Show when={local.showStatus}>
                <MediaStatusIcon scoped class="media-status-icon" status={status()} />
              </Show>
              {local.media.title?.userPreferred}
            </span>
          </A>
        </div>
        {/* Body and footer both render the whole cover and clip it to their own area, so the hover zoom spills over the card edges but not over the footer */}
        <div class="body">
          <ImageLoader scoped class="cover" fadeIn={local.coverFadeIn} src={local.media.coverImage?.extraLarge || local.media.coverImage?.large} />
        </div>
        <Show when={episodesBehind() && episodesBehind() <= 18}>
          <div class="episodes-behind" role="img" aria-label={`${episodesBehind()} episode${episodesBehind() === 1 ? "" : "s"} behind`} style={{ "--episodes-behind": episodesBehind() }} />
        </Show>
        <Show when={(local.showFooter && mediaListEntry()) || local.characterRole || local.staffRole || local.recommendation || local.relationType}>
          <div class="footer">
            <ImageLoader scoped class="cover" fadeIn={local.coverFadeIn} src={local.media.coverImage?.extraLarge || local.media.coverImage?.large} />
            <Show when={local.showFooter && mediaListEntry()}>
              <MediaCardFooter scoped class="media-card-footer" media={local.media} entry={mediaListEntry()} hideScore={local.hideFooterScore} showTotal={local.footerTotal} scoreFormat={local.scoreFormat} progressIncrement={local.progressIncrement} afterProgressMutation={local.afterProgressMutation} onProgressChange={(key, value) => {
                local.onProgressIncrement?.();
                if (key === "progress") setProgress(value);
              }} />
            </Show>
            <Show when={local.characterRole}>
              <MediaCardCharacterRole edge={local.characterRole} languages={local.voiceActorLanguages} media={local.media} />
            </Show>
            <Show when={local.staffRole}>
              <MediaCardStaffRole role={local.staffRole} media={local.media} malLinks={local.malLinks} />
            </Show>
            <Show when={local.recommendation}>
              <MediaCardRecommendationRating recommendation={local.recommendation} mediaId={local.recommendationMediaId} afterMutation={local.afterRecommendationRating} />
            </Show>
            <Show when={local.relationType}>
              <MediaCardRelationType relationType={local.relationType} format={local.media.format ?? local.media.type} />
            </Show>
          </div>
        </Show>
        <Show when={local.quickActions && !local.selectable && hover.isActionsOpen()}>
          <div class="actions">
            <MediaQuickActions scoped class="media-quick-actions" media={local.media} mediaListEntry={quickActionsEntry()} status={quickActionsEntry()?.status} fetchListEntry={local.fetchListEntry} afterMutation={quickActionsAfterMutation()} afterDelete={quickActionsAfterDelete()} />
          </div>
        </Show>
        {/* Score is its own badge group, so it stays in the top right while the other badges wrap next to it */}
        <div class="top">
          <MediaBadges {...badges} scoped class="media-badges" media={local.media} entry={mediaListEntry()} scoreFormat={local.scoreFormat} />
          <MediaBadges scoped class="media-badges score" media={local.media} entry={mediaListEntry()} showScore={local.showScore} showScoreDelta={local.showScoreDelta} scoreFormat={local.scoreFormat} />
        </div>
        <Show when={local.rank}>
          <div class="rank">#{local.rank}</div>
        </Show>
        <Show when={local.selectable}>
          <div class="selection-check">
            <CheckIcon scoped />
          </div>
        </Show>
        <Show when={hover?.isOpen()}>
          <Show when={local.hoverCard}>
            <HoverPortal>
              <MediaHoverCard media={local.media} entry={mediaListEntry()} episodesBehind={episodesBehind()} showDates={local.showDates} loading={local.loading} ref={hover.floatingRef} />
            </HoverPortal>
          </Show>
        </Show>
      </Show>
    </div>
  )
}

import { A } from "@solidjs/router";
import { For, Match, Show, splitProps, Switch } from "solid-js";
import { translateToInternalSearchParams } from "@/api/apiTranslations.js";
import { MediaBadges } from "@/components/media/MediaBadges.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import Score from "@/components/media/Score.scoped.jsx";
import Status from "@/components/media/Status.jsx";
import { BulletList } from "@/components/ui/BulletList.scoped.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import { capitalize, formatMediaFormat, languageFromCountry } from "@/utils/formatUtils.js";
import "./MediaUsersCard.scoped.css";

/**
 * Wide media card with the list entries of many users next to the cover. Every extra feature is opt-in and off by default.
 * The card fills the height it is given, and the users scroll when they don't fit. Use it inside a VirtualGrid with the wide columns
 *
 * @param {Object} props
 * @param {Object} [props.media] Anilist media, card renders as an empty skeleton without it
 * @param {Object[]} props.userEntries List entries of the users in the order they are shown. Each has its Anilist user with the avatar and mediaListOptions
 * @param {Object} [props.combinedEntry] Combined values of the users: the average score out of 10 and the total repeat count, shown on the cover
 * @param {boolean} [props.showScore] Global average score badge on the cover
 * @param {boolean} [props.showAdult] 18+ badge for adult media
 * @param {boolean} [props.showHaltedStatus] Hiatus or cancelled release status badge
 * @param {boolean} [props.showFooter] Episode, chapter or volume count and the average score of the users at the bottom of the cover
 * @param {boolean} [props.hoverCard] Media info popup when hovering the cover
 * @param {boolean} [props.quickActions] Edit and list status buttons for the viewers own entry when hovering the cover
 * @param {boolean} [props.showRepeats] Rewatch / reread count badges of the users, and their total on the cover
 * @param {boolean} [props.showNotes] Notes badges of the users
 * @param {boolean} [props.showAdvancedScores] Advanced scores badges of the users, shown only when the entry has them
 */
export function MediaUsersCard(props) {
  const [cover, badges, local, scoping] = splitProps(props, ["showScore", "showAdult", "showHaltedStatus", "showFooter", "hoverCard", "quickActions"], ["showRepeats", "showNotes", "showAdvancedScores"], ["media", "userEntries", "combinedEntry", "class"]);

  return (
    <div {...scoping} data-scope-root classList={{ "media-users-card": !local.class, [local.class]: !!local.class }} style={{ "--media-background-color": local.media?.coverImage?.color }}>
      <Show when={local.media}>
        <div class="wrapper">
          <Show when={local.media.bannerImage}>
            <img class="banner" src={local.media.bannerImage} alt="" />
          </Show>
          <div class="cover">
            <MediaCard {...cover} media={local.media} mediaListEntry={local.combinedEntry} showRepeats={badges.showRepeats} footerTotal otherUsersEntry fetchListEntry ignoreGlobalEdits hideTitle />
          </div>
          <div class="content">
            <p class="title line-clamp">{local.media.title.userPreferred}</p>
            <ol class="users">
              <For each={local.userEntries}>{entry => (
                <li>
                  <A scoped class="user" href={"/user/" + entry.user.name}>
                    <img class="avatar" src={entry.user.avatar.large} alt="" />
                    <div class="identity">
                      <span class="name">{entry.user.name}</span>
                      <Show when={entry.status !== "COMPLETED"}>
                        <Status scoped class="status" friend={entry} media={local.media} type={local.media.type} />
                      </Show>
                    </div>
                    <UserHoverCard user={entry.user} />
                  </A>
                  <MediaBadges {...badges} scoped class="badges" media={local.media} entry={entry} scoreFormat={entry.user.mediaListOptions.scoreFormat} />
                  <Score scoped class="score" highlight score={entry.score} format={entry.user.mediaListOptions.scoreFormat || "POINT_10_DECIMAL"} />
                </li>
              )}</For>
            </ol>
            <MediaFacts media={local.media} />
          </div>
        </div>
      </Show>
    </div>
  );
}

function MediaFacts(props) {
  const searchUrl = () => "/ani/search/" + props.media.type.toLowerCase();
  const isForeign = () => props.media.countryOfOrigin && props.media.countryOfOrigin !== "JP";

  return (
    <BulletList scoped class="facts">
      <Show when={translateToInternalSearchParams.format[props.media.format]}>{format => (
        <li>
          <Show when={isForeign()} fallback={<Link href={`${searchUrl()}?format=${format()}`}>{formatMediaFormat(props.media.format)}</Link>}>
            <Link href={`${searchUrl()}?format=${format()}&country=${props.media.countryOfOrigin}`}>
              {formatMediaFormat(props.media.format)} ({languageFromCountry(props.media.countryOfOrigin)})
            </Link>
          </Show>
        </li>
      )}</Show>
      <li>
        <Switch fallback={<Link href={`${searchUrl()}/tba`}>TBA</Link>}>
          <Match when={props.media.type === "ANIME" && props.media.season && props.media.seasonYear}>
            <Link href={`${searchUrl()}/${props.media.season.toLowerCase()}-${props.media.seasonYear}`}>{capitalize(props.media.season)} {props.media.seasonYear}</Link>
          </Match>
          <Match when={props.media.startDate?.year}>
            <Link href={`${searchUrl()}?year=${props.media.startDate.year}`}>{props.media.startDate.year}</Link>
          </Match>
        </Switch>
      </li>
    </BulletList>
  );
}

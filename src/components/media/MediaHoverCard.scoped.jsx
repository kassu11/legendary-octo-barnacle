import { For, Show } from "solid-js";
import { formatAnilistDate, formatAnilistDateDelta, plural } from "@/utils/formatUtils";
import { EpisodeTime2 } from "@/components/media/EpisodeTime";
import "./MediaHoverCard.scoped.css";
import { ImageLoader } from "./ImageLoader.scoped";
import { MediaFormatAndSeason } from "@/components/media/MediaFormatAndSeason.scoped.jsx";
import { StudioIcon } from "@/assets/icons.jsx";
import { BulletList } from "@/components/ui/BulletList.scoped.jsx";

export function MediaHoverCard(props) {
  return (
    <div class="hover-card" classList={{ loading: props.loading }} style={{ "--media-background-color": props.media?.coverImage?.color }} ref={props.ref}>
      <ImageLoader scoped class="image-loader" waitBeforeFade={300} fadeIn src={props.media?.bannerImage} />
      <div class="header">
        <p class="title">{props.media?.title.userPreferred}</p>
        <Show when={props.media?.studios?.edges.some(edge => edge.isMain)}>
          <div class="studios">
            <StudioIcon scoped class="icon" />
            <span class="visually-hidden">Studios: </span>
            <BulletList>
              <For each={props.media.studios.edges}>{edge => (
                <Show when={edge.isMain}>
                  <li>{edge.node.name}</li>
                </Show>
              )}</For>
            </BulletList>
          </div>
        </Show>
        <Show when={props.media?.nextAiringEpisode?.episode && props.media?.nextAiringEpisode?.airingAt}>
          <p class="episodes">
            <Show when={props.media?.format !== "MOVIE"} fallback="Movie ">
              Ep {props.media?.nextAiringEpisode.episode}{" "}
            </Show>
            <EpisodeTime2 airingAt={props.media?.nextAiringEpisode.airingAt} flavorText="airing in " day=" day" hour=" hour" fallback={
              <EpisodeTime2 airingAt={props.media?.nextAiringEpisode.airingAt} flavorText="airing in " minute=" minute" fallback="has aired" />
            } />
          </p>
        </Show>
        <Show when={props.episodesBehind}>
          <p class="episodes-behind">
            {props.episodesBehind} episode{plural(props.episodesBehind)} behind
          </p>
        </Show>
      </div>
      <Show when={props.media?.genres?.length}>
        <div class="genres">
          <For each={props.media?.genres}>{genre => (
            <p>{genre}</p>
          )}</For>
        </div>
      </Show>
      <div class="footer">
        <MediaFormatAndSeason media={props.media} />
        <Show when={props.showDates && (formatAnilistDate(props.entry?.startedAt) || formatAnilistDate(props.entry?.completedAt))}>
          <BulletList scoped class="dates">
            <Show when={formatAnilistDate(props.entry?.startedAt)}>{date => (
              <li>{date()}</li>
            )}</Show>
            <Show when={formatAnilistDate(props.entry?.completedAt)}>{date => (
              <li>{date()}</li>
            )}</Show>
            <Show when={formatAnilistDateDelta(props.entry?.startedAt, props.entry?.completedAt)}>{delta => (
              <li>{delta()}</li>
            )}</Show>
          </BulletList>
        </Show>
      </div>
    </div>
  );
}

import { onMount, Show } from "solid-js";
import { createHover, HoverPortal } from "@/hooks/createHover";
import { ImageLoader } from "@/components/media/ImageLoader.scoped";
import { MediaFormatAndSeason } from "@/components/media/MediaFormatAndSeason.scoped.jsx";
import { HeartIcon } from "@/assets/icons.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import "./PersonHoverCard.scoped.css";

/**
 * Hover card of a character or a staff member for the parent element, in the same style as the media hover card.
 * It replaces the hover of the media card it is in, so they don't open at the same time
 *
 * @example
 * <A href={characterUrl}>
 *   <img src={character.image.large} alt="" />
 *   <PersonHoverCard name={character.name.userPreferred} image={character.image.large} note="Main character" media={media} />
 * </A>
 *
 * @param {Object} props
 * @param {string} props.name
 * @param {string} props.image
 * @param {boolean} [props.mediaCover] Show the media cover in place of the image, for parent elements that already show the image in a large size
 * @param {string} [props.kind] What the person is, like "Voice actor (Japanese)"
 * @param {number} [props.favourites]
 * @param {Object} [props.media] Anilist media for the cover, the details and the background
 * @param {string} [props.mediaLabel] How the person relates to the media, like "Most known from"
 * @param {string} [props.note] Role of the person in the media
 */
export function PersonHoverCard(props) {
  const hover = createHover({ placements: ["right-start", "right-end", "left-start", "left-end", "bottom", "top"], offset: 16, stopPropagation: true });
  const anchor = document.createTextNode("");
  onMount(() => hover.triggerRef(anchor.parentElement));
  const cover = () => props.mediaCover && props.media?.coverImage?.large;

  return (
    <>
      {anchor}
      <Show when={hover.isOpen()}>
        <HoverPortal>
          <div class="person-hover-card" style={{ "--media-background-color": props.media?.coverImage?.color }} ref={hover.floatingRef}>
            <ImageLoader scoped class="image-loader" waitBeforeFade={300} fadeIn src={props.media?.bannerImage} />
            <img class="portrait" src={cover() || props.image} alt="" />
            <div class="details">
              <div class="person">
                <p class="name">{props.name}</p>
                <Show when={props.kind}>
                  <p class="kind">{props.kind}</p>
                </Show>
                <Show when={props.favourites}>
                  <p class="favourites">
                    <HeartIcon scoped class="icon" />
                    <span class="visually-hidden">Favourites: </span>
                    {numberCommas(props.favourites)}
                  </p>
                </Show>
              </div>
              <Show when={props.media || props.note}>
                <div class="media">
                  <Show when={props.media && props.mediaLabel}>
                    <p class="label">{props.mediaLabel}</p>
                  </Show>
                  <Show when={props.media?.title}>
                    <p class="title line-clamp">{props.media.title.userPreferred}</p>
                  </Show>
                  <Show when={props.note}>
                    <p class="note line-clamp">{props.note}</p>
                  </Show>
                </div>
              </Show>
            </div>
            <Show when={props.media}>
              <div class="footer">
                <MediaFormatAndSeason media={props.media} />
              </div>
            </Show>
          </div>
        </HoverPortal>
      </Show>
    </>
  );
}

import { A } from "@solidjs/router";
import { For, Show, splitProps } from "solid-js";
import { HeartIcon, StudioIcon } from "@/assets/icons.jsx";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import "./StudioCard.scoped.css";

/**
 * Link card of a studio with the covers of its most popular media
 *
 * @param {Object} props
 * @param {Object} props.studio Anilist studio with id, name, isAnimationStudio, favourites and media.nodes
 */
export function StudioCard(props) {
  const [local, scoping] = splitProps(props, ["studio", "class"]);
  const covers = () => local.studio.media?.nodes || [];
  const coversBackToFront = () => covers().toReversed();

  return (
    <A
      {...scoping}
      scoped
      data-scope-root
      classList={{ "studio-card": !local.class, [local.class]: !!local.class }}
      href={"/ani/studio/" + local.studio.id + "/" + formatTitleToUrl(local.studio.name)}
      style={{ "--scoped-color": covers()[0]?.coverImage.color || "var(--text-muted)" }}
    >
      <div class="covers" aria-hidden="true">
        <Show when={covers().length} fallback={<StudioIcon scoped class="placeholder" />}>
          <For each={coversBackToFront()}>{(media, index) => (
            <img
              src={media.coverImage.large}
              alt=""
              loading="lazy"
              style={{ "--scoped-depth": covers().length - 1 - index() }}
            />
          )}</For>
        </Show>
      </div>
      <div class="details">
        <span class="name line-clamp">{local.studio.name}</span>
        <span class="info">
          <StudioIcon scoped />
          {local.studio.isAnimationStudio ? "Animation studio" : "Studio"}
        </span>
        <Show when={local.studio.favourites}>
          <span class="info">
            <HeartIcon scoped class="heart" />
            {local.studio.favourites.toLocaleString()}
          </span>
        </Show>
      </div>
    </A>
  );
}

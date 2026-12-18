import { Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { ArrowLeftLineIcon, ArrowLeftRightIcon, ArrowRightLineIcon, CornerLeftUpIcon, GitBranchOutlineIcon, GlobeIcon, LayersIcon, LinkOutlineIcon, PackageIcon, SplitIcon, SproutIcon, UserIcon, WandIcon } from "@/assets/icons.jsx";
import { formatMediaFormat, formatRelationType } from "@/utils/formatUtils.js";
import "./MediaCardRelationType.scoped.css";

const relationIcons = {
  PREQUEL: ArrowLeftLineIcon,
  SEQUEL: ArrowRightLineIcon,
  PARENT: CornerLeftUpIcon,
  SIDE_STORY: GitBranchOutlineIcon,
  SPIN_OFF: SplitIcon,
  ALTERNATIVE: ArrowLeftRightIcon,
  ADAPTATION: WandIcon,
  SOURCE: SproutIcon,
  CHARACTER: UserIcon,
  SUMMARY: LayersIcon,
  COMPILATION: LayersIcon,
  CONTAINS: PackageIcon,
  SAME_UNIVERSE: GlobeIcon,
};

/**
 * Relation type of the media at the bottom of a media card
 * @param {Object} props
 * @param {string} props.relationType Anilist relation type, e.g. SEQUEL
 * @param {string} [props.format] Anilist media format of the related media, e.g. TV
 */
export function MediaCardRelationType(props) {
  return (
    <p class="media-card-relation-type" data-relation={props.relationType}>
      <span class="icon">
        <Dynamic component={relationIcons[props.relationType] ?? LinkOutlineIcon} />
      </span>
      <span class="text">
        <span class="label">{formatRelationType(props.relationType)}</span>
        <Show when={props.format}>
          <span class="format">{formatMediaFormat(props.format)}</span>
        </Show>
      </span>
    </p>
  );
}

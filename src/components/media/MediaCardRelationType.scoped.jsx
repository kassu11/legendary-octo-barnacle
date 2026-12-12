import { Dynamic } from "solid-js/web";
import { ArrowLeftLineIcon, ArrowLeftRightIcon, ArrowRightLineIcon, CornerLeftUpIcon, GitBranchOutlineIcon, LayersIcon, LinkOutlineIcon, PackageIcon, SplitIcon, SproutIcon, UserIcon, WandIcon } from "@/assets/icons.jsx";
import { formatRelationType } from "@/utils/formatUtils.js";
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
};

/**
 * Relation type of the media at the bottom of a media card
 * @param {Object} props
 * @param {string} props.relationType Anilist relation type, e.g. SEQUEL
 */
export function MediaCardRelationType(props) {
  return (
    <p class="media-card-relation-type" data-relation={props.relationType}>
      <span class="icon">
        <Dynamic component={relationIcons[props.relationType] ?? LinkOutlineIcon} />
      </span>
      <span class="label">{formatRelationType(props.relationType)}</span>
    </p>
  );
}

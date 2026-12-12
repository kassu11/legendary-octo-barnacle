import { formatRelationType } from "@/utils/formatUtils.js";
import "./MediaCardRelationType.scoped.css";

/**
 * Relation type of the media at the bottom of a media card
 * @param {Object} props
 * @param {string} props.relationType Anilist relation type, e.g. SEQUEL
 */
export function MediaCardRelationType(props) {
  return (
    <p class="media-card-relation-type" data-relation={props.relationType}>{formatRelationType(props.relationType)}</p>
  );
}

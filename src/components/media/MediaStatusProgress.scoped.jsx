import { For, Show } from "solid-js";
import "./MediaStatusProgress.scoped.css";
import { MediaStatusIcon } from "@/components/media/MediaStatusIcon.scoped";
import { Tooltip } from "@/components/Tooltip.scoped";
import { formatUsersMediaStatus } from "@/utils/formatUtils.js";

// Order of the status bar segments
const SEGMENTS = [
  { status: "CURRENT", type: "anime" },
  { status: "CURRENT", type: "manga" },
  { status: "REPEATING", type: "anime" },
  { status: "REPEATING", type: "manga" },
  { status: "COMPLETED" },
  { status: "PAUSED" },
  { status: "DROPPED" },
  { status: "PLANNING" },
];

/**
 * Bar of how many of the media are on the users list, split by the list status. Renders nothing when none of them are on the list, unless alwaysShow is set
 * @param {Object} props
 * @param {{ listed: number, total: number, missing?: number, manga?: { [status: string]: number }, [status: string]: number }} props.counts Media count of each list status, how many are on the list, how many there are in total and how many have an unknown list status. The manga of each list status are also counted in manga, the rest are anime
 * @param {string} [props.missingLabel] Label of the media with an unknown list status
 * @param {boolean} [props.alwaysShow]
 */
export function MediaStatusProgress(props) {
  const mangaCount = status => props.counts.manga?.[status] || 0;
  const countOf = ({ status, type }) => {
    if (type === "manga") return mangaCount(status);
    if (type === "anime") return (props.counts[status] || 0) - mangaCount(status);
    return props.counts[status] || 0;
  };
  const hasBothTypes = ({ status, type }) => !!type && mangaCount(status) > 0 && mangaCount(status) < props.counts[status];

  return (
    <Show when={props.alwaysShow || props.counts.listed}>
      <div class="media-status-progress">
        <div class="bar">
          <For each={SEGMENTS}>{segment => (
            <Show when={countOf(segment)}>
              <div
                class="segment"
                classList={{ divided: segment.type === "manga" && hasBothTypes(segment) }}
                attr:data-status={segment.status}
                style={{ width: `${countOf(segment) / props.counts.total * 100}%` }}
              >
                <Tooltip>{formatUsersMediaStatus(segment.status, segment.type)} {countOf(segment)}</Tooltip>
              </div>
            </Show>
          )}</For>
          <Show when={props.counts.missing}>
            <div class="segment missing" style={{ width: `${props.counts.missing / props.counts.total * 100}%` }}>
              <Tooltip>{props.missingLabel} {props.counts.missing}</Tooltip>
            </div>
          </Show>
        </div>
        <ul class="legend">
          <For each={SEGMENTS}>{segment => (
            <Show when={countOf(segment)}>
              <li classList={{ "both-types": hasBothTypes(segment), manga: segment.type === "manga" }}>
                <MediaStatusIcon status={segment.status} />
                <span class="status-label">
                  {formatUsersMediaStatus(segment.status, segment.type)}
                </span>
                <span class="count">{countOf(segment)}</span>
                <Show when={hasBothTypes(segment)}>
                  <span class="combined-count">{props.counts[segment.status]}</span>
                </Show>
              </li>
            </Show>
          )}</For>
          <Show when={props.counts.missing}>
            <li>
              <span class="missing-swatch" />
              {props.missingLabel} {props.counts.missing}
            </li>
          </Show>
          <li class="total">{props.counts.listed} / {props.counts.total}</li>
        </ul>
      </div>
    </Show>
  );
}

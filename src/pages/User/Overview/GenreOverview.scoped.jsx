import { A } from "@solidjs/router";
import { For, Show } from "solid-js";
import { ArrowRightIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import "./GenreOverview.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

export function GenreOverview(props) {
  const userUrl = () => "/user/" + props.userName + "/" + props.type;
  const percentage = genre => Math.round(genre.count / props.total * 100);

  return (
    <section data-scope-root class="genre-overview">
      <div class="header">
        <h2>{props.title}</h2>
        <A scoped class="header-button" noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)} href={userUrl() + "/stats/genres"}>
          <span>View all</span>
          <ArrowRightIcon scoped class="icon" />
        </A>
      </div>
      <ol>
        <For each={props.genres}>{genre => (
          <li>
            <A scoped noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)} href={userUrl() + "/list?genre=" + encodeURIComponent(genre.genre) + "&list=" + COMBINED_LIST + "&userStatus=-PLANNING"} style={{ "--genre-percentage": percentage(genre) + "%" }}>
              <span class="name">{genre.genre}</span>
              <span class="count">{numberCommas(genre.count)}</span>
              <span class="percentage">{percentage(genre)}%</span>
              <Tooltip placements={["top", "bottom"]}>
                <p class="tooltip-title">{genre.genre}</p>
                <p>{numberCommas(genre.count)} {props.type} ({percentage(genre)}%)</p>
                <Show when={props.type === "anime"} fallback={<p>{numberCommas(genre.chaptersRead)} chapters read</p>}>
                  <p>{(genre.minutesWatched / 60 / 24).toFixed(1)} days watched</p>
                </Show>
                <Show when={genre.meanScore}>
                  <p>Mean score {genre.meanScore}</p>
                </Show>
              </Tooltip>
            </A>
          </li>
        )}</For>
      </ol>
    </section>
  );
}

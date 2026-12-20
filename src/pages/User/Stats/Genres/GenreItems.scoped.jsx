import { A } from "@solidjs/router";
import { Show } from "solid-js";
import { ArrowRightIcon, SearchIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import { GenresCardStats } from "./GenresCardStats.scoped.jsx";
import { GenreMediaCards } from "./GenreMediaCards.scoped.jsx";
import { GenreVirtualGrid } from "./GenreVirtualGrid.scoped.jsx";
import "./GenreItems.scoped.css";

export function GenreItems(props) {
  const listUrl = genre => "/user/" + props.userName + "/" + props.type + "/list?genre=" + encodeURIComponent(genre.genre) + "&list=" + COMBINED_LIST + "&userStatus=" + (props.planned ? "PLANNING" : "-PLANNING");
  const searchUrl = genre => "/ani/search/" + props.type + "?onList=false&genre=" + encodeURIComponent(genre.genre);
  const share = genre => {
    if (props.metric === "meanScore") return genre.meanScore / (props.maxScore || 1) * 100;
    return genre[props.metric] / (props.totals[props.metric] || 1) * 100;
  };
  const shareLabel = () => {
    if (props.metric === "count") return "Of all " + (props.planned ? "planned" : props.type === "anime" ? "watched" : "read") + " " + props.type;
    if (props.type === "anime") return props.planned ? "Of all planned watch time" : "Of all watch time";
    return props.planned ? "Of all planned chapters" : "Of all chapters read";
  };

  return (
    <GenreVirtualGrid each={props.genres}>{(genre, i) => (
      <div class="item">
        <div class="header" style={{ "--genre-percentage": share(genre) + "%" }}>
          <p class="ranking">#{i() + 1}</p>
          <h3>{genre.genre}</h3>
          <Show when={props.metric !== "meanScore"}>
            <p class="percentage">
              {share(genre).toFixed(2)}%
              <Tooltip placements={["top", "bottom"]}>{shareLabel()}</Tooltip>
            </p>
          </Show>
          <A scoped class="search-button" href={searchUrl(genre)} aria-label={"Search " + genre.genre + " " + props.type + " not on the list"}>
            <SearchIcon scoped class="search-icon" />
            <Tooltip placements={["top", "bottom"]}>Search {props.type} not on the list</Tooltip>
          </A>
          <A scoped class="header-button" noScroll href={listUrl(genre)} aria-label="View list">
            <span class="label">View list</span>
            <ArrowRightIcon scoped class="icon" />
          </A>
        </div>
        <GenresCardStats type={props.type} genre={genre} totalCount={props.totals.count} planned={props.planned} />
        <GenreMediaCards type={props.type} media={genre.media} />
      </div>
    )}</GenreVirtualGrid>
  );
}

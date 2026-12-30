import { createEffect, createMemo, For, on, Show } from "solid-js";
import { useHref, useResolvedPath } from "@solidjs/router";
import { userStatsMangaUnit } from "@/state/globalState.js";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";
import { statsListUrl } from "@/pages/User/Stats/statsListUrl.js";
import { useWidth } from "./useWidth.jsx";
import { DraggableScrollContainerScoped } from "./DraggableScrollContainer.scoped.jsx";
import { capitalize, numberCommas } from "@/utils/formatUtils.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { numberUtils } from "@/utils/utils.js";
import "./StatsYearLineCharts.scoped.css";

/**
 * @param {Object} props
 * @param {Object} props.source What the stats were calculated from, see statsListUrl
 * @param {string} props.listParam Search param of the media list that filters by the year of the point
 * @param {{ year: number, season?: string }[]} props.data
 */
export function StatsYearLineChartsScoped(props) {
  let container;
  let scrollContainer;
  const containerWidth = useWidth(() => scrollContainer);
  const metric = () => {
    if (props.sort === "progress") return props.type === "anime" ? "minutesWatched" : userStatsMangaUnit();
    return props.sort;
  };
  const max = createMemo(() => props.data.reduce((acc, stat) => Math.max(acc, stat[metric()]), 0));

  const inlinePadding = 32;
  const topPadding = 64;
  const bottomPadding = 48;
  const width = () => Math.max(56, containerWidth() / props.data.length);
  const getX = (x) => inlinePadding + x * width();
  const getY = (stat) => Math.ceil((1 - stat / (max() || 1)) * 200 + topPadding);

  createEffect(on([containerWidth, () => props.data], () => {
    container?.classList.add("no-motion");

    setTimeout(() => {
      container?.classList.remove("no-motion");
    }, 100);
  }));

  const path = createMemo(() => {
    const rounding = .35;
    return props.data.map((year, i, arr) => {
      if (i === 0) {
        return "M" + getX(i) + " " + getY(year[metric()]);
      }
      if (i < arr.length - 1) {
        return "S" + numberUtils.lerp(getX(i), getX(i - 1), rounding) + " " + numberUtils.lerp(getY(year[metric()]), getY(year[metric()]) + (getY(arr[i - 1][metric()]) - getY(arr[i + 1][metric()])) / 2, rounding) + "," + getX(i) + " " + getY(year[metric()]);
      }
      return "S" + numberUtils.lerp(getX(i), getX(i - 1), rounding) + " " + numberUtils.lerp(getY(year[metric()]), getY(arr[i - 1][metric()]), rounding) + "," + getX(i) + " " + getY(year[metric()]);
    }).join("");
  });

  const pathFill = createMemo(() => {
    return path() + "L" + getX(props.data.length - 1) + " " + getY(0) + "L" + inlinePadding + " " + getY(0);
  });

  return (
    <Show when={props.data.length}>
      <section class="no-motion" ref={elem => container = elem}>
        <div class="section-header">
          <h2>{props.heading}</h2>
          <div class="settings">
            <SortHeaderButtons type={props.type} mangaUnit={userStatsMangaUnit()} state={props.sort} setState={props.setSort} />
          </div>
        </div>
        <DraggableScrollContainerScoped ref={elem => scrollContainer = elem}>
          <svg width={getX(props.data.length - 1) + inlinePadding} height={getY(0) + bottomPadding}>
            <path d={pathFill()} stroke="none" stroke-width="0" fill="color-mix(in oklab, var(--user-color), transparent 85%)"/>
            <rect x="0" y={getY(0)} width="100%" height={bottomPadding} fill="none" stroke="none"
                  pointer-events="all"/>
            <path d={path()} stroke="black" stroke-width="5" fill="transparent"/>
            <For each={props.data}>{(year, i) => {
              const href = useHref(useResolvedPath(() => statsListUrl(props.source, { [props.listParam]: year.year, ...(year.season && { season: year.season }) })));
              // A click that ends a drag is prevented
              const openList = e => {
                if (!e.defaultPrevented) scrollToSubNavigationOnOpen(new URL(href(), window.location.origin).pathname);
              };

              return (
                <g class="item">
                  <a href={href()} noscroll draggable={false} onClick={openList}>
                    <rect x={getX(i()) - width() / 2} y="0" width={width()} height="100%" fill="none" stroke="none"
                          pointer-events="all"/>
                    <circle cx={getX(i())} cy={getY(year[metric()])} r="6" pointer-events="none"/>
                    <text fill="currentColor" class="text" x={getX(i())} y="0"
                          style={{translate: `0 ${getY(year[metric()]) - 10}px`}} text-anchor="middle">
                      <Show when={metric() === "minutesWatched"} fallback={numberCommas(year[metric()])}>
                        {numberCommas(Math.ceil(year[metric()] / 60))}
                      </Show>
                    </text>
                    <Show when={year.season}>
                      <text class="year" x={getX(i())} y={getY(0) + 20} text-anchor="middle">{capitalize(year.season)}</text>
                    </Show>
                    <text class="year" x={getX(i())} y={getY(0) + (year.season ? 37 : 29)} text-anchor="middle">{year.year}</text>
                  </a>
                </g>
              );
            }}</For>
          </svg>
        </DraggableScrollContainerScoped>
      </section>
    </Show>
  );
}

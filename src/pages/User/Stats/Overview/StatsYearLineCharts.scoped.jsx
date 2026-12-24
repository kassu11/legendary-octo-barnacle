import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { useHref, useResolvedPath } from "@solidjs/router";
import { useUser } from "@/state/providers.js";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import { useWidth } from "./useWidth.jsx";
import { DraggableScrollContainerScoped } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { numberUtils } from "@/utils/utils.js";
import "./StatsYearLineCharts.scoped.css";

export function StatsYearLineChartsScoped(props) {
  let container;
  const [max, setMax] = createSignal(0);
  const containerWidth = useWidth(() => container);
  const metric = () => {
    if (props.sort === "progress") return props.type === "anime" ? "minutesWatched" : "chaptersRead";
    return props.sort;
  };
  const { user } = useUser();

  const inlinePadding = 32;
  const topPadding = 64;
  const bottomPadding = 48;
  const width = () => Math.max(50, containerWidth() / props.data.length);
  const getX = (x) => inlinePadding + x * width();
  const getY = (stat) => Math.ceil((1 - stat / max()) * 200 + topPadding);

  createEffect(() => {
    const maxValue = props.data.reduce((acc, v) => Math.max(acc, v[metric()]), 0);
    setMax(maxValue);
  });

  createEffect(on(containerWidth, () => {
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
            <SortHeaderButtons type={props.type} state={props.sort} setState={props.setSort} />
          </div>
        </div>
        <DraggableScrollContainerScoped>
          <svg width={getX(props.data.length - 1) + inlinePadding} height={getY(0) + bottomPadding}>
            <path d={pathFill()} stroke="none" stroke-width="0" fill="color-mix(in oklab, var(--user-color), transparent 85%)"/>
            <rect x="0" y={getY(0)} width="100%" height={bottomPadding} fill="none" stroke="none"
                  pointer-events="all"/>
            <path d={path()} stroke="black" stroke-width="5" fill="transparent"/>
            <For each={props.data}>{(year, i) => {
              const yearValue = year.releaseYear || year.startYear;
              const href = useHref(useResolvedPath(() => "/user/" + user().name + "/" + props.type + "/list?" + props.listParam + "=" + yearValue + "&list=" + COMBINED_LIST + "&userStatus=-PLANNING"));

              return (
                <g class="item">
                  <a href={href()} noscroll>
                    <rect x={getX(i()) - width() / 2} y="0" width={width()} height="100%" fill="none" stroke="none"
                          pointer-events="all"/>
                    <circle cx={getX(i())} cy={getY(year[metric()])} r="6" pointer-events="none"/>
                    <text fill="currentColor" class="text" x={getX(i())} y="0"
                          style={{translate: `0 ${getY(year[metric()]) - 10}px`}} text-anchor="middle">
                      <Show when={metric() === "minutesWatched"} fallback={numberCommas(year[metric()])}>
                        {numberCommas(Math.ceil(year[metric()] / 60))}
                      </Show>
                    </text>
                    <text fill="currentColor" class="year" x={getX(i())} y={getY(0) + 29}
                          text-anchor="middle">{yearValue}</text>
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

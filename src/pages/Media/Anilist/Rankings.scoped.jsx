import { A } from "@solidjs/router";
import { createMemo, ErrorBoundary, For, Show } from "solid-js";
import { translateToInternalSearchParams } from "@/api/apiTranslations.js";
import { HeartIcon, StarIcon } from "@/assets/icons.jsx";
import { capitalize, formatMediaFormat, numberCommas } from "@/utils/formatUtils.js";
import "./Rankings.scoped.css";

const MEDAL_RANK = 10;

export const Rankings = (props) => {
  const groups = createMemo(() => {
    const rated = { type: "RATED", title: "Highest rated", rankings: [] };
    const popular = { type: "POPULAR", title: "Most popular", rankings: [] };
    for (const ranking of props.rankings || []) {
      if (ranking.type === "POPULAR") popular.rankings.push(ranking);
      else rated.rankings.push(ranking);
    }
    return [rated, popular].filter(group => group.rankings.length);
  });

  const period = ranking => {
    if (ranking.allTime) return "All time";
    if (ranking.season) return capitalize(ranking.season) + " " + ranking.year;
    return ranking.year;
  };

  const medal = ranking => {
    if (ranking.rank > MEDAL_RANK) return undefined;
    if (ranking.allTime) return "gold";
    if (ranking.season) return "bronze";
    return "silver";
  };

  const searchUrl = ranking => {
    const header = ranking.type === "POPULAR" ? "popular" : "top";
    const query = new URLSearchParams();
    const format = translateToInternalSearchParams.format[ranking.format];
    if (format) query.set("format", format);
    if (ranking.season) query.set("season", ranking.season.toLowerCase());
    if (!ranking.allTime && ranking.year) query.set("year", ranking.year);
    if (props.isAdult) query.set("age", "any");
    const queryString = query.toString();
    return "/ani/search/" + props.type.toLowerCase() + "/" + header + (queryString ? "?" + queryString : "");
  };

  return (
    <ErrorBoundary fallback="Ranking error">
      <Show when={groups().length}>
        <section class="rankings" classList={{ loading: props.loading }}>
          <h2>Rankings</h2>
          <For each={groups()}>{group => (
            <div class="group" data-type={group.type}>
              <h3>
                <Show when={group.type === "POPULAR"} fallback={<StarIcon scoped class="icon" />}>
                  <HeartIcon scoped class="icon" />
                </Show>
                {group.title}
              </h3>
              <ol>
                <For each={group.rankings}>{ranking => (
                  <li data-medal={medal(ranking)}>
                    <A scoped class="ranking" href={searchUrl(ranking)}>
                      <span class="rank">#{numberCommas(ranking.rank)}</span>
                      <span class="period">{period(ranking)}</span>
                      <Show when={ranking.format}>
                        <span class="format">{formatMediaFormat(ranking.format)}</span>
                      </Show>
                    </A>
                  </li>
                )}</For>
              </ol>
            </div>
          )}</For>
        </section>
      </Show>
    </ErrorBoundary>
  );
};

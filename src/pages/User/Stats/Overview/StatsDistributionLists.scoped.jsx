import { Link } from "@/components/ui/Link.scoped.jsx";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { userStatsMangaUnit } from "@/state/globalState.js";
import { statsListUrl } from "@/pages/User/Stats/statsListUrl.js";
import { capitalize, countryNameFromCountryCode, formatMediaFormat, numberCommas } from "@/utils/formatUtils.js";
import { DistributionFooterScoped } from "./DistributionFooter.scoped.jsx";
import "./StatsDistributionLists.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

export function StatsDistributionListsScoped(props) {
  const countSum = groups => groups.reduce((sum, group) => sum + group.count, 0);
  const formatTotal = createMemo(() => countSum(props.formats));
  const statusTotal = createMemo(() => countSum(props.statuses));
  const countryTotal = createMemo(() => countSum(props.countries));
  const countVolumes = () => userStatsMangaUnit() === "volumesRead";

  return (
    <Show when={props.formats.length || props.statuses.length || props.countries.length}>
      <section class="user-profile-stats-formats">
        <Show when={props.formats.length}>
          <div class="group">
            <h2>Format Distribution</h2>
            <ol>
              <For each={props.formats}>{format => (
                <li>
                  <div>
                    <div class="container">
                      <Link scoped class="title" noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}
                         href={statsListUrl(props.source, { format: format.format })}>{formatMediaFormat(format.format)}</Link>
                      <p class="score">{format.meanScore || ""}</p>
                    </div>
                    <DistributionFooterScoped type={props.type} stats={format} volumes={countVolumes() || format.format === "NOVEL"}/>
                  </div>
                  <div class="right">
                    <p class="percent">{(format.count / formatTotal() * 100).toFixed(2)}%</p>
                    <p class="count">{numberCommas(format.count)}/{numberCommas(formatTotal())}</p>
                  </div>
                </li>
              )}</For>
            </ol>
          </div>
        </Show>
        <Show when={props.statuses.length}>
          <div class="group">
            <h2>Status Distribution</h2>
            <ol>
              <For each={props.statuses}>{status => (
                <li>
                  <div>
                    <div class="container">
                      <Link scoped class="title" noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)} href={statsListUrl(props.source, { userStatus: status.status })}>
                        <Switch fallback={capitalize(status.status)}>
                          <Match when={status.status === "CURRENT"}>
                            <Switch>
                              <Match when={props.type === "anime"}>Watching</Match>
                              <Match when={props.type === "manga"}>Reading</Match>
                            </Switch>
                          </Match>
                          <Match when={status.status === "REPEATING"}>
                            <Switch>
                              <Match when={props.type === "anime"}>Rewatching</Match>
                              <Match when={props.type === "manga"}>Rereading</Match>
                            </Switch>
                          </Match>
                        </Switch>
                      </Link>
                      <p class="score">{status.meanScore || ""}</p>
                    </div>
                    <DistributionFooterScoped type={props.type} stats={status} volumes={countVolumes()}/>
                  </div>
                  <div class="right">
                    <p class="percent">{(status.count / statusTotal() * 100).toFixed(2)}%</p>
                    <p class="count">{numberCommas(status.count)}/{numberCommas(statusTotal())}</p>
                  </div>
                </li>
              )}</For>
            </ol>
          </div>
        </Show>
        <Show when={props.countries.length}>
          <div class="group">
            <h2>Country Distribution</h2>
            <ol>
              <For each={props.countries}>{country => (
                <li>
                  <div>
                    <div class="container">
                      <Link scoped class="title" noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}
                         href={statsListUrl(props.source, { countryOfOrigin: country.country })}>{countryNameFromCountryCode(country.country)}</Link>
                      <p class="score">{country.meanScore || ""}</p>
                    </div>
                    <DistributionFooterScoped type={props.type} stats={country} volumes={countVolumes()}/>
                  </div>
                  <div class="right">
                    <p class="percent">{(country.count / countryTotal() * 100).toFixed(2)}%</p>
                    <p class="count">{numberCommas(country.count)}/{numberCommas(countryTotal())}</p>
                  </div>
                </li>
              )}</For>
            </ol>
          </div>
        </Show>
      </section>
    </Show>
  );
}

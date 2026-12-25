import { Link } from "@/components/ui/Link.scoped.jsx";
import { createEffect, createSignal, For, Match, Show, Switch } from "solid-js";
import { useUser } from "@/state/providers.js";
import { capitalize, countryNameFromCountryCode, formatMediaFormat, numberCommas } from "@/utils/formatUtils.js";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import { DistributionFooterScoped } from "./DistributionFooter.scoped.jsx";
import "./StatsDistributionLists.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

export function StatsDistributionListsScoped(props) {
  const [formats, setFormats] = createSignal();
  const {user} = useUser();

  createEffect(() => {
    setFormats(props.formats.reduce((acc, v) => acc + v.count, 0));
  });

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
                         href={"/user/" + user().name + "/" + props.type + "/list?format=" + encodeURIComponent(format.format) + "&list=" + COMBINED_LIST + "&userStatus=-PLANNING"}>{formatMediaFormat(format.format)}</Link>
                      <p class="score">{format.meanScore || ""}</p>
                    </div>
                    <DistributionFooterScoped type={props.type} stats={format} volumesRead={format.format === "NOVEL" ? format.volumesRead : undefined}/>
                  </div>
                  <div class="right">
                    <p class="percent">{(format.count / formats() * 100).toFixed(2)}%</p>
                    <p class="count">{numberCommas(format.count)}/{formats()}</p>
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
                      <Link scoped class="title" noScroll onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)} href={"/user/" + user().name + "/" + props.type + "/list?userStatus=" + encodeURIComponent(status.status) + "&list=" + COMBINED_LIST}>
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
                    <DistributionFooterScoped type={props.type} stats={status}/>
                  </div>
                  <div class="right">
                    <p class="percent">{(status.count / formats() * 100).toFixed(2)}%</p>
                    <p class="count">{numberCommas(status.count)}/{formats()}</p>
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
                         href={"/user/" + user().name + "/" + props.type + "/list?countryOfOrigin=" + encodeURIComponent(country.country) + "&list=" + COMBINED_LIST + "&userStatus=-PLANNING"}>{countryNameFromCountryCode(country.country)}</Link>
                      <p class="score">{country.meanScore || ""}</p>
                    </div>
                    <DistributionFooterScoped type={props.type} stats={country}/>
                  </div>
                  <div class="right">
                    <p class="percent">{(country.count / formats() * 100).toFixed(2)}%</p>
                    <p class="count">{numberCommas(country.count)}/{formats()}</p>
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

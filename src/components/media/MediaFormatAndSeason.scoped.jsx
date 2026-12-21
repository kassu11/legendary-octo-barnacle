import { Match, Show, Switch } from "solid-js";
import { BulletList } from "@/components/ui/BulletList.scoped.jsx";
import { capitalize, formatMediaDuration, formatMediaFormat, formatMediaStatus, languageFromCountry, plural } from "@/utils/formatUtils";
import "./MediaFormatAndSeason.scoped.css";

/**
 * Footer of the hover cards, like "TV • 12 Episodes" on the left and "Spring 2021" on the right
 * @param {Object} props
 * @param {Object} props.media Anilist media
 */
export function MediaFormatAndSeason(props) {
  return (
    <div class="media-format-and-season" data-scope-root>
      <BulletList>
        <Show when={props.media?.format} fallback={<li>Format TBA</li>}>
          <li>
            <Switch>
              <Match when={!props.media?.countryOfOrigin || props.media.countryOfOrigin === "JP"}>
                {formatMediaFormat(props.media?.format)}
              </Match>
              <Match when={props.media?.countryOfOrigin !== "JP"}>
                {formatMediaFormat(props.media?.format)} ({languageFromCountry(props.media?.countryOfOrigin)})
              </Match>
            </Switch>
          </li>
        </Show>
        <li>
          <Switch>
            <Match when={props.media?.type === "MANGA"}>
              <Switch>
                <Match when={props.media?.format === "NOVEL" && props.media?.volumes}>
                  {props.media?.volumes} Volume{plural(props.media?.volumes)}
                </Match>
                <Match when={props.media?.chapters}>
                  {props.media?.chapters} Chapter{plural(props.media?.chapters)}
                </Match>
                <Match when={props.media?.status}>
                  {formatMediaStatus(props.media?.status)}
                </Match>
              </Switch>
            </Match>
            <Match when={props.media?.type === "ANIME"}>
              <Switch>
                <Match when={props.media?.format === "MOVIE" && props.media?.duration}>
                  {formatMediaDuration(props.media.duration)}
                </Match>
                <Match when={props.media?.format !== "MOVIE" && props.media?.episodes}>
                  {props.media?.episodes} Episode{plural(props.media?.episodes)}
                </Match>
              </Switch>
            </Match>
          </Switch>
        </li>
      </BulletList>
      <span>
        <Switch>
          <Match when={props.media?.type === "MANGA"}>
            <Switch>
              <Match when={props.media?.startDate?.year}>
                {props.media?.startDate.year}
              </Match>
              <Match when={props.media?.startDate?.year == null}>
                TBA
              </Match>
            </Switch>
          </Match>
          <Match when={props.media?.type === "ANIME"}>
            <Switch>
              <Match when={props.media?.seasonYear && props.media?.season}>
                {capitalize(props.media?.season)} {props.media?.seasonYear}
              </Match>
              <Match when={props.media?.startDate?.year}>
                {props.media?.startDate.year}
              </Match>
              <Match when={props.media?.startDate?.year == null}>
                TBA
              </Match>
            </Switch>
          </Match>
        </Switch>
      </span>
    </div>
  );
}

import { Link } from "@/components/ui/Link.scoped.jsx";
import { createRenderEffect, createSignal, ErrorBoundary, For, on, Show } from "solid-js";
import { countryNameFromCountryCode, formatAnilistDate, formatMediaDuration, formatMediaSource, formatTitleToUrl } from "@/utils/formatUtils";
import { translateToInternalSearchParams } from "@/api/apiTranslations";
import { useAuthentication } from "@/state/providers";
import { ChevronDownIcon } from "@/assets/icons.jsx";
import "./ExtraInfo.scoped.css";

export const ExtraInfo = (props) => {
  const { authUserData } = useAuthentication();
  const titleLanguage = () => authUserData()?.data.options.titleLanguage;
  const [expanded, setExpanded] = createSignal(false);
  createRenderEffect(on(() => props.media?.id, () => setExpanded(false)));
  const studioUrl = studio => "/ani/studio/" + studio.id + "/" + formatTitleToUrl(studio.name) + (props.media.isAdult ? "?age=any" : "");

  return (
    <ErrorBoundary fallback="Details error">
      <Show when={props.media}>
        <section class="details" classList={{ loading: props.loading, expanded: expanded() }}>
          <h2>Details</h2>
          <dl id="media-details-list">
            <Show when={props.media.studios?.edges.filter(edge => edge.isMain)}>{edges => (
              <Show when={edges().length}>
                <div>
                  <dt>Studios</dt>
                  <dd>
                    <ul>
                      <For each={edges()}>{edge => <li><Link href={studioUrl(edge.node)}>{edge.node.name}</Link></li>}</For>
                    </ul>
                  </dd>
                </div>
              </Show>
            )}</Show>
            <Show when={props.media.source}>
              <div>
                <dt>Source</dt>
                <dd>
                  <Link href={"/ani/search/" + props.media.type.toLowerCase() + "?source=" + translateToInternalSearchParams.source[props.media.source] + (props.media.isAdult ? "&age=rx" : "")}>
                    {formatMediaSource(props.media.source)}
                  </Link>
                </dd>
              </div>
            </Show>
            <Show when={props.media.episodes}>
              <div><dt>Episodes</dt><dd>{props.media.episodes}</dd></div>
            </Show>
            <Show when={props.media.volumes}>
              <div><dt>Volumes</dt><dd>{props.media.volumes}</dd></div>
            </Show>
            <Show when={props.media.chapters}>
              <div><dt>Chapters</dt><dd>{props.media.chapters}</dd></div>
            </Show>
            <Show when={props.media.duration}>
              <div><dt>Duration</dt><dd>{formatMediaDuration(props.media.duration)}</dd></div>
            </Show>
            <Show when={formatAnilistDate(props.media.startDate)}>{date => (
              <div><dt>Start date</dt><dd>{date()}</dd></div>
            )}</Show>
            <Show when={formatAnilistDate(props.media.endDate)}>{date => (
              <div><dt>End date</dt><dd>{date()}</dd></div>
            )}</Show>
            <Show when={props.media.countryOfOrigin}>
              <div><dt>Country</dt><dd>{countryNameFromCountryCode(props.media.countryOfOrigin)}</dd></div>
            </Show>
            <Show when={props.media.studios?.edges.filter(edge => edge.isMain === false)}>{edges => (
              <Show when={edges().length}>
                <div>
                  <dt>Producers</dt>
                  <dd>
                    <ul>
                      <For each={edges()}>{edge => <li><Link href={studioUrl(edge.node)}>{edge.node.name}</Link></li>}</For>
                    </ul>
                  </dd>
                </div>
              </Show>
            )}</Show>
            <Show when={titleLanguage() !== "ENGLISH" && props.media.title.english}>
              <div><dt>English</dt><dd>{props.media.title.english}</dd></div>
            </Show>
            <Show when={titleLanguage() !== "ROMAJI" && props.media.title.romaji}>
              <div><dt>Romaji</dt><dd>{props.media.title.romaji}</dd></div>
            </Show>
            <Show when={titleLanguage() !== "NATIVE" && props.media.title.native}>
              <div><dt>Native</dt><dd>{props.media.title.native}</dd></div>
            </Show>
            <Show when={props.media.synonyms?.length}>
              <div>
                <dt>Synonyms</dt>
                <dd>
                  <Show when={props.media.synonyms.length > 1} fallback={props.media.synonyms[0]}>
                    <details class="synonyms">
                      <summary>
                        <span class="first">{props.media.synonyms[0]}</span>
                        <span class="more">+{props.media.synonyms.length - 1}</span>
                        <ChevronDownIcon scoped class="chevron" />
                      </summary>
                      <ul>
                        <For each={props.media.synonyms.slice(1)}>{synonym => <li>{synonym}</li>}</For>
                      </ul>
                    </details>
                  </Show>
                </dd>
              </div>
            </Show>
          </dl>
          <button class="more" aria-expanded={expanded()} aria-controls="media-details-list" onClick={() => setExpanded(state => !state)}>
            <ChevronDownIcon scoped class="chevron" />
            <Show when={expanded()} fallback="More">Less</Show>
          </button>
        </section>
      </Show>
    </ErrorBoundary>
  );
};

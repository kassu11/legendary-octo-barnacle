import { createRenderEffect, createSignal, ErrorBoundary, For, on, Show } from "solid-js";
import { ChevronDownIcon } from "@/assets/icons.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { useAuthentication } from "@/state/providers";
import { formatAnilistDate } from "@/utils/formatUtils";
import { malStudioUrl } from "@/utils/malUtils";
import "./ExtraInfo.scoped.css";

/**
 * @param {Object} props
 * @param {Object} props.media Media from the Tenrai API
 * @param {boolean} [props.loading]
 */
export function ExtraInfoJikan(props) {
  const { authUserData } = useAuthentication();
  const titleLanguage = () => authUserData()?.data.options.titleLanguage ?? "ROMAJI";
  const [expanded, setExpanded] = createSignal(false);
  createRenderEffect(on(() => props.media.url, () => setExpanded(false)));
  const releaseDates = () => (props.media.aired || props.media.published)?.prop;

  return (
    <ErrorBoundary fallback="Details error">
      <section class="details" classList={{ loading: props.loading, expanded: expanded() }}>
        <h2>Details</h2>
        <dl id="media-details-list">
          <StudioRow name="Studios" studios={props.media.studios} />
          <TextRow name="Source" value={props.media.source} />
          <TextRow name="Episodes" value={props.media.episodes} />
          <TextRow name="Volumes" value={props.media.volumes} />
          <TextRow name="Chapters" value={props.media.chapters} />
          <TextRow name="Duration" value={props.media.duration} />
          <TextRow name="Start date" value={formatAnilistDate(releaseDates()?.from)} />
          <TextRow name="End date" value={formatAnilistDate(releaseDates()?.to)} />
          <TextRow name="Broadcast" value={props.media.broadcast?.string} />
          <TextRow name="Rating" value={props.media.rating} />
          <Show when={props.media.serializations?.length}>
            <div>
              <dt>Serialization</dt>
              <dd>
                <ul>
                  <For each={props.media.serializations}>{magazine => <li><Link external href={magazine.url}>{magazine.name}</Link></li>}</For>
                </ul>
              </dd>
            </div>
          </Show>
          <StudioRow name="Producers" studios={props.media.producers} />
          <StudioRow name="Licensors" studios={props.media.licensors} />
          <TextRow name="English" value={!titleLanguage().startsWith("ENGLISH") && props.media.title_english} />
          <TextRow name="Romaji" value={!titleLanguage().startsWith("ROMAJI") && props.media.title} />
          <TextRow name="Native" value={!titleLanguage().startsWith("NATIVE") && props.media.title_japanese} />
          <Show when={props.media.title_synonyms?.length}>
            <div>
              <dt>Synonyms</dt>
              <dd>
                <Show when={props.media.title_synonyms.length > 1} fallback={props.media.title_synonyms[0]}>
                  <details class="synonyms">
                    <summary>
                      <span class="first">{props.media.title_synonyms[0]}</span>
                      <span class="more">+{props.media.title_synonyms.length - 1}</span>
                      <ChevronDownIcon scoped class="chevron" />
                    </summary>
                    <ul>
                      <For each={props.media.title_synonyms.slice(1)}>{synonym => <li>{synonym}</li>}</For>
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
    </ErrorBoundary>
  );
}

function TextRow(props) {
  return (
    <Show when={props.value}>
      <div>
        <dt>{props.name}</dt>
        <dd>{props.value}</dd>
      </div>
    </Show>
  );
}

function StudioRow(props) {
  return (
    <Show when={props.studios?.length}>
      <div>
        <dt>{props.name}</dt>
        <dd>
          <ul>
            <For each={props.studios}>{studio => <li><Link href={malStudioUrl(studio)}>{studio.name}</Link></li>}</For>
          </ul>
        </dd>
      </div>
    </Show>
  );
}

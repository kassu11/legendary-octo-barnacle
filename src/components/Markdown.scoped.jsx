import { createMemo, For, Match, Show, Switch } from "solid-js";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { PersonCard } from "@/components/media/PersonCard.scoped.jsx";
import { StudioCard } from "@/components/StudioCard.scoped.jsx";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import { YoutubeEmbed } from "@/components/YoutubeEmbed.scoped.jsx";
import { linkedEntries } from "@/state/globalState.js";
import { parseLooseMarkdown } from "@/utils/markdown/looseMarkdown.js";
import { parseStrictMarkdown } from "@/utils/markdown/strictMarkdown.js";
import "./Markdown.scoped.css";

const alignClass = node => node.align && "align-" + node.align;

function LinkedCard(props) {
  const linked = () => linkedEntries[props.entry][props.id];

  return (
    <Show when={linked()} fallback={<Link scoped class="link" external href={props.href}>{props.href}</Link>}>
      <Switch fallback={
        <span class="person-card">
          <Show when={linked().data}>
            <PersonCard type={props.entry} person={linked().data} />
          </Show>
        </span>
      }>
        <Match when={props.entry === "media"}>
          <span class="media-card">
            <MediaCard scoped class="media-card" media={linked().data} modified={linked().modified} hoverCard />
          </span>
        </Match>
        <Match when={props.entry === "studio"}>
          <span class="studio-card">
            <Show when={linked().data}>
              <StudioCard studio={linked().data} />
            </Show>
          </span>
        </Match>
      </Switch>
    </Show>
  );
}

// The only elements and attributes that markdown can create
const elements = {
  p: (node, children) => <p class={alignClass(node)}>{children}</p>,
  h1: (node, children) => <h1 class={alignClass(node)}>{children}</h1>,
  h2: (node, children) => <h2 class={alignClass(node)}>{children}</h2>,
  h3: (node, children) => <h3 class={alignClass(node)}>{children}</h3>,
  h4: (node, children) => <h4 class={alignClass(node)}>{children}</h4>,
  h5: (node, children) => <h5 class={alignClass(node)}>{children}</h5>,
  h6: (node, children) => <h6 class={alignClass(node)}>{children}</h6>,
  div: (node, children) => <div class={alignClass(node)}>{children}</div>,
  center: (_, children) => <div class="align-center">{children}</div>,
  blockquote: (_, children) => <blockquote>{children}</blockquote>,
  pre: (_, children) => <pre>{children}</pre>,
  codeCenter: (_, children) => <span class="code-center">{children}</span>,
  hr: () => <hr />,
  br: () => <br />,

  ul: (_, children) => <ul>{children}</ul>,
  ol: (node, children) => <ol start={node.start}>{children}</ol>,
  li: (_, children) => <li>{children}</li>,

  table: (_, children) => <div class="table"><table>{children}</table></div>,
  caption: (_, children) => <caption>{children}</caption>,
  thead: (_, children) => <thead>{children}</thead>,
  tbody: (_, children) => <tbody>{children}</tbody>,
  tfoot: (_, children) => <tfoot>{children}</tfoot>,
  tr: (_, children) => <tr>{children}</tr>,
  th: (node, children) => <th class={alignClass(node)} colspan={node.colspan} rowspan={node.rowspan}>{children}</th>,
  td: (node, children) => <td class={alignClass(node)} colspan={node.colspan} rowspan={node.rowspan}>{children}</td>,

  details: (node, children) => <details class="block" open={node.open}>{children}</details>,
  summary: (_, children) => <summary>{children}</summary>,
  spoiler: (node, children) => (
    <details class="spoiler" classList={{ block: node.block }} data-label={node.label || "SPOILERS"}>
      <summary><div class="text">{children}</div></summary>
    </details>
  ),

  strong: (_, children) => <strong>{children}</strong>,
  em: (_, children) => <em>{children}</em>,
  del: (_, children) => <del>{children}</del>,
  u: (_, children) => <span class="underline">{children}</span>,
  code: (_, children) => <code>{children}</code>,
  kbd: (_, children) => <kbd>{children}</kbd>,
  mark: (_, children) => <mark>{children}</mark>,
  small: (_, children) => <small>{children}</small>,
  big: (_, children) => <span class="big">{children}</span>,
  sup: (_, children) => <sup>{children}</sup>,
  sub: (_, children) => <sub>{children}</sub>,
  span: (_, children) => <span>{children}</span>,
  font: (node, children) => <font attr:color={node.color}>{children}</font>,

  a: (node, children) => <Link scoped class="link" external href={node.href}>{children}</Link>,
  mention: node => <Link scoped class="link" href={"/user/" + node.name}>{"@" + node.name}<UserHoverCard user={{ name: node.name }} /></Link>,
  img: node => <img src={node.src} alt={node.alt ?? ""} width={node.width} height={node.height} />,
  video: node => <video src={node.src} width={node.width} autoplay={node.autoplay} prop:muted={true} loop controls playsinline />,
  youtube: node => <span class="youtube"><YoutubeEmbed videoId={node.videoId} /></span>,
  card: node => <LinkedCard entry={node.entry} id={node.id} href={node.href} />,
};

const maxDepth = 100;

function createElements(nodes = [], depth = 0) {
  if (depth > maxDepth) return [];
  return nodes.map(node => typeof node === "string" ? node : elements[node.type](node, createElements(node.children, depth + 1)));
}

/**
 * Text from AniList or MyAnimeList
 *
 * @param {Object} props
 * @param {string} props.text
 * @param {boolean} [props.singleLineBreaks] Shows single line breaks, true by default
 */
export function Markdown(props) {
  const text = createMemo(() => props.text || "");

  return <div data-scope-root class="markdown">{createElements(parseLooseMarkdown(text(), props.singleLineBreaks ?? true))}</div>;
}

/**
 * Preview of a text that is going to be posted to AniList. Syntax that isn't in its simplest form is shown as plain text.
 *
 * @param {Object} props
 * @param {string} props.text
 */
export function StrictMarkdown(props) {
  // Compared as strings, so typing renders only the edited block again and the videos in the other blocks keep playing
  const blocks = createMemo(() => parseStrictMarkdown(props.text || "").map(block => JSON.stringify(block)));

  return <div data-scope-root class="markdown"><For each={blocks()}>{block => createElements([JSON.parse(block)])}</For></div>;
}

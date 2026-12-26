const link = /https?:\/\/[^\s()<>[\]\\'"`]+/;
const media = /https:\/\/[^\s()<>[\]\\'"`]+/;
// AniList reads an embed up to the last closing parenthesis before a space
const embedEnd = /\)(?!\S*\))/;

const box = /<(?<tag>p(?= )|div)(?: align="(?<align>left|center|right|justify)")?>(?<box>(?:(?!<\/?(?:p|div)\b|```)[^])+)<\/\k<tag>>/;

// Marks in the only order they can be nested in. A mark can't contain itself or the marks before it
const marks = {
  box: new RegExp(`^${box.source}$`),
  // AniList reads the end mark as a part of a url before it, and mixes the end marks of strikethrough to these, so they need a space between them
  center: /^~~~(?: (?=~~(?!~))|(?!\s|~(?!!)))(?<center>(?:!~(?!~~$)|!(?=~~~$)|(?!~~~|!~)[^])+)(?:(?<=~~|:\/\/[^\s()*~!<]*) |(?<!\s|[^!]~|:\/\/[^\s()*~!<]*))~~~$/,
  spoiler: /~!(?:\{(?<label>[^{}<>\n]+)\} )?(?![\s{])(?<spoiler>(?:(?!~!|!~).)+)(?:(?<=~~) |(?<![\s~]))!~/,
  strong: /(?<!\*)\*\*(?!\s)(?<strong>(?:[^*\n]|\*[^*\n]+\*)+)(?<!\s)\*\*(?!\*)/,
  em: /(?<!\*)\*(?!\s)(?<em>[^*\n]+)(?<![\s\\])\*(?!\*)/,
  del: /(?<!~)~~(?!\s)(?<del>[^~\n]+)(?<!\s)~~(?!~)/,
  u: /<u>(?!\s)(?<u>(?:(?!<\/?u>).)+)(?<!\s)<\/u>/,
};
// Doesn't change the text, so it can be between any of the marks
const span = /<span>(?<span>(?:(?!<\/?span>).)+)<\/span>/;
export const leaves = [
  /\\(?<escape>[\\`*{}[\]()#+\-.!_>|])/,
  /&#(?<codePoint>\d{1,6});/,
  /(?<!`)`(?!\s)(?<code>[^`\n]+)(?<!\s)`(?!`)/,
  `\\[(?<text>(?! )[^[\\]\\n]+(?<! )| img\\S+ )\\]\\((?<href>${link.source})\\)`,
  `(?<![A-Za-z\\d])img(?<width>[1-9]\\d{0,3}%?)?\\((?<image>${media.source})${embedEnd.source}`,
  `(?<![A-Za-z\\d])webm\\((?<video>${media.source})${embedEnd.source}`,
  /(?<![A-Za-z\d])youtube\(https:\/\/www\.youtube\.com\/watch\?v=(?<videoId>[\w-]{11})\)/,
  /(?<![^\s*~>!])(?<mediaUrl>https:\/\/anilist\.co\/(?:anime|manga)\/(?<mediaId>\d+)(?:\/[\w-]*){0,2})(?![^\s*~!<])/,
  `(?<![^\\s*~>!])(?<url>${link.source}(?<![?!.,:;*_~&]))`,
  /(?<![^\s>])@(?<mention>[A-Za-z\d]+)/,
  /(?<lineBreak>\n|<br>)/,
];
const markNames = Object.keys(marks);
const patterns = [...markNames, "leaves"].map((_, order) => (
  new RegExp([...Object.values(marks).slice(order), span, ...leaves].map(pattern => pattern.source ?? pattern).join("|"), "g")
));

function createUrl(url) {
  const [, entry, id] = url.match(/^https:\/\/anilist\.co\/(character|staff|studio)\/(\d{1,9})(?:\/[\w-]*){0,2}$/) ?? [];
  return entry ? { type: "card", entry, id: Number(id), href: url } : { type: "a", href: url, children: [url] };
}

function createLeaf(groups) {
  if (groups.escape) return groups.escape;
  if (groups.codePoint) return String.fromCodePoint(groups.codePoint);
  if (groups.code) return { type: "code", children: [groups.code] };
  if (groups.text) return { type: "a", href: groups.href, children: groups.text[0] === " " ? parseInline(groups.text.trim(), markNames.length) : groups.text.split("<br>").flatMap((line, i) => i ? [{ type: "br" }, line] : line) };
  if (groups.image) return { type: "img", src: groups.image, width: groups.width };
  if (groups.video) return { type: "video", src: groups.video, autoplay: true };
  if (groups.videoId) return { type: "youtube", videoId: groups.videoId };
  if (groups.mediaId) return { type: "card", entry: "media", id: Number(groups.mediaId), href: groups.mediaUrl };
  if (groups.url) return createUrl(groups.url);
  if (groups.mention) return { type: "mention", name: groups.mention };
  return { type: "br" };
}

function parseInline(text, order = 0, previousChar = " ") {
  const nodes = [];
  let position = 0;
  for (const { 0: match, index, groups } of text.matchAll(patterns[order])) {
    // AniList links only names that are after a space or a tag
    if (groups.mention && index === 0 && !" >".includes(previousChar)) continue;
    if (index > position) nodes.push(text.slice(position, index));
    const type = groups.span ? "span" : markNames.find(name => groups[name]);
    if (type) {
      const content = groups[type];
      const contentOrder = type === "span" ? order : markNames.indexOf(type) + 1;
      nodes.push({ type: groups.tag ?? type, align: groups.align, label: groups.label, children: parseInline(content, contentOrder, match[match.lastIndexOf(content) - 1]) });
    } else nodes.push(createLeaf(groups));
    position = index + match.length;
  }
  if (position < text.length) nodes.push(text.slice(position));
  return nodes;
}

// Items are numbered from one without gaps, and every level is indented with two spaces
function parseList(lines) {
  const levels = [];
  for (const line of lines) {
    const [, indent, number, text] = line.match(/^((?: {2})*)(?:-|([1-9]\d*)\.) (\S.*)$/) ?? [];
    const level = indent?.length / 2;
    if (!text || level > levels.length || level > 5) return null;
    levels.length = Math.min(levels.length, level + 1);
    const type = number ? "ol" : "ul";
    if (level === levels.length) {
      const list = { type, children: [] };
      levels.at(-1)?.children.at(-1).children.push(list);
      levels.push(list);
    }
    const list = levels[level];
    if (list.type !== type || (number && Number(number) !== list.children.length + 1)) return null;
    list.children.push({ type: "li", children: parseInline(text) });
  }
  return levels[0];
}

function parseLines(text, quoteDepth, previousType) {
  if (text === "---") return { type: "hr" };
  const heading = text.match(/^(#{1,5}) ([^\s#](?:.*[^\s#])?)$/);
  if (heading) return { type: "h" + heading[1].length, children: parseInline(heading[2]) };
  const lines = text.split("\n");
  if (quoteDepth < 5 && lines.every(line => /^>(?: |$)/.test(line))) {
    return { type: "blockquote", children: parseBlocks(lines.map(line => line.slice(2)).join("\n"), quoteDepth + 1) };
  }
  const list = parseList(lines);
  // AniList joins lists that are after each other
  return list && list.type !== previousType ? list : { type: "p", children: parseInline(text) };
}

const blocks = new RegExp([
  `${box.source}(?=\\n\\n|\\n?$)`,
  /```\n(?<code>[^]*?)\n```(?=\n\n|\n?$)/,
  /~!(?:\{(?<label>[^{}<>\n]+)\})?\n(?<spoiler>(?:(?!~!)[^])*?)\n!~(?=\n\n|\n?$)/,
  /(?<lines> *\S.*(?:\n *\S.*)*)/,
].map(pattern => pattern.source ?? pattern).join("|"), "g");

function parseBlocks(text, quoteDepth) {
  const nodes = [];
  for (const { 0: block, groups } of text.matchAll(blocks)) {
    if (groups.box) nodes.push(...parseInline(block));
    else if (groups.code) nodes.push({ type: "pre", children: [groups.code] });
    else if (groups.spoiler) nodes.push({ type: "spoiler", block: true, label: groups.label, children: parseBlocks(groups.spoiler, quoteDepth) });
    else nodes.push(parseLines(groups.lines, quoteDepth, nodes.at(-1)?.type));
  }
  return nodes;
}

/**
 * Parses only syntax that also works on AniList, and only the one form of it that is listed here. Everything else is shown as plain text.
 *
 * Blocks are separated with an empty line:
 * - Paragraph: `text`, a single line break stays as a line break. `<br>` is also a line break, and works in headings and list items
 * - Heading: `# text` to `##### text`
 * - Lists: `- text` and `1. text`, nested items are indented with two spaces
 * - Quote: `> text` on every line
 * - Line: `---`
 * - Code: lines between ` ``` ` lines
 * - Spoiler: blocks between a `~!` or `~!{label}` line and a `!~` line
 *
 * Aligned text is a whole paragraph, heading or list item inside `<p align="right">text</p>` (left, center, right or justify).
 * `<div>text</div>` groups text and can also have the `align`. Both can have empty lines, but not other blocks.
 *
 * Centered text is a whole paragraph, heading or list item inside `~~~text~~~`.
 *
 * Marks inside of text have to be nested in this order:
 * `~!spoiler!~` or `~!{label} spoiler!~`, `**bold**`, `*italic*`, `~~strikethrough~~`, `<u>underline</u>`, then any of
 * `[text](url)`, `[ img(url) ](url)`, `img(url)`, `img220(url)`, `img50%(url)`, `webm(url)`, `youtube(https://www.youtube.com/watch?v=id)`,
 * `` `code` ``, `https://url`, `https://anilist.co/anime/1` (also manga, character, staff and studio) and `@name`. `<span>text</span>` can be between any of them.
 *
 * Strikethrough needs a space next to the other marks made of `~`: `~~~ ~~text~~ ~~~` and `~!~~text~~ !~`
 *
 * @param {string} source
 * @returns {(string | Object)[]} Nodes for `Markdown.scoped.jsx`
 */
export function parseStrictMarkdown(source) {
  return parseBlocks(source.replaceAll("\r", ""), 0);
}

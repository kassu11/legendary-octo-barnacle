const safeUrl = (value = "") => {
  if (value.length > 4000) return undefined;
  if (/^\/\w/.test(value)) return "https://anilist.co" + value;
  return value.match(/^<?(https?:\/\/.+?)>?(?:\s+["'].*["'])?$/i)?.[1];
};
const size = value => value?.match(/^(\d{1,4}%?)(?:px)?$/i)?.[1];
const span = value => value?.match(/^\d{1,2}$/)?.[0];
const color = value => value?.match(/^(?:#[\da-f]{3,8}|[a-z]{3,20})$/i)?.[0];
const align = value => value?.match(/^(?:left|center|right|justify)$/i)?.[0].toLowerCase();
const text = (value = "") => value;
const flag = value => value !== undefined;

// Every supported tag: [kind, node type, supported attributes]. Tags and attributes that aren't listed are never rendered.
// "inline" and "block" tags wrap text, "container" tags wrap paragraphs, "structure" tags wrap only other tags, "void" tags are empty
const tags = new Map(Object.entries({
  b: ["inline", "strong"], strong: ["inline", "strong"], i: ["inline", "em"], em: ["inline", "em"], cite: ["inline", "em"],
  del: ["inline", "del"], strike: ["inline", "del"], s: ["inline", "del"], u: ["inline", "u"], ins: ["inline", "u"],
  code: ["inline", "code"], tt: ["inline", "code"], kbd: ["inline", "kbd"], mark: ["inline", "mark"], small: ["inline", "small"], big: ["inline", "big"],
  sup: ["inline", "sup"], sub: ["inline", "sub"], span: ["inline", "span"], font: ["inline", "font", { color }], a: ["inline", "a", { href: safeUrl }],
  video: ["inline", "video", { src: safeUrl, width: size, autoplay: flag }],
  br: ["void", "br"], hr: ["void", "hr"], img: ["void", "img", { src: safeUrl, alt: text, width: size, height: size }],
  center: ["container", "center"], div: ["container", "div", { align }], blockquote: ["container", "blockquote"], details: ["container", "details", { open: flag }],
  p: ["block", "p", { align }], summary: ["block", "summary"], caption: ["block", "caption"], li: ["block", "li"],
  h1: ["block", "h1", { align }], h2: ["block", "h2", { align }], h3: ["block", "h3", { align }],
  h4: ["block", "h4", { align }], h5: ["block", "h5", { align }], h6: ["block", "h6", { align }],
  td: ["block", "td", { align, colspan: span, rowspan: span }], th: ["block", "th", { align, colspan: span, rowspan: span }],
  ul: ["structure", "ul"], ol: ["structure", "ol"], table: ["structure", "table"], tr: ["structure", "tr"],
  thead: ["structure", "thead"], tbody: ["structure", "tbody"], tfoot: ["structure", "tfoot"],
}));
// Opening one of these closes everything up to its parent, because the closing tags are optional
const parents = { li: ["ul", "ol"], td: ["tr"], th: ["tr"], tr: ["table", "thead", "tbody", "tfoot"], thead: ["table"], tbody: ["table"], tfoot: ["table"] };

const entities = new Map(Object.entries({
  amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: "\u00a0", ensp: "\u2002", emsp: "\u2003", thinsp: "\u2009", zwnj: "\u200c", zwj: "\u200d", shy: "\u00ad",
  lpar: "(", rpar: ")", lsqb: "[", rsqb: "]", tilde: "~", excl: "!", ast: "*", lowbar: "_", grave: "`", num: "#", hellip: "…", mdash: "—", ndash: "–",
  copy: "©", reg: "®", trade: "™", hearts: "♥", bull: "•", middot: "·", times: "×", deg: "°", larr: "←", uarr: "↑", rarr: "→", darr: "↓",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
}));
const emphases = { "**": "strong", "__": "strong", "~~": "del", "*": "em", "_": "em" };
const closingMarks = { "**": /\*\*/g, "__": /__/g, "~~": /\S~~/g, "*": /(?<!\*)(?:\*\*)*\*(?!\*)/g, "_": /[^\s_]_(?![\p{L}\p{N}])/gu };
// These need text right after the start and before the end, other marks can have spaces
const spacedMarks = new Set(["~~", "_"]);
const maxDepth = 60;

// Spoiler marks that have a pair are replaced with these characters before parsing, the rest are plain text
const spoilerStart = "\ue000";
const spoilerEnd = "\ue001";
const restoreSpoilerMarks = text => text.replaceAll(spoilerStart, "~!").replaceAll(spoilerEnd, "!~");

const inlineToken = /[\\\n&<`![~*_@\ue000\ue001]|img|youtube|webm|https?:\/\/|www\./gi;
const wordCharacter = /[\p{L}\p{N}]/u;
const isWordCharacter = char => char !== undefined && wordCharacter.test(char);
const isSpace = char => char === undefined || char === " " || char === "\n";

function matchAt(pattern, text, index) {
  pattern.lastIndex = index;
  return pattern.exec(text);
}

function decodeEntities(text) {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{1,8}));/gi, (entity, decimal, hex, name) => {
    if (name) return entities.get(name) ?? entity;
    const codePoint = decimal ? Number(decimal) : Number.parseInt(hex, 16);
    return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
  });
}

// The depth limit keeps texts with thousands of unclosed brackets fast
function closingBracket(text, start, open, close) {
  for (let i = start, depth = 0; i < text.length && depth < 10; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i;
  }
  return -1;
}

function urlInParentheses(text, start) {
  const end = text[start] === "(" ? closingBracket(text, start, "(", ")") : -1;
  return end === -1 ? null : { url: decodeEntities(text.slice(start + 1, end).trim()), end: end + 1 };
}

function linkAt(text, start, references) {
  const labelEnd = closingBracket(text, start, "[", "]");
  if (labelEnd === -1) return null;
  const label = text.slice(start + 1, labelEnd);
  const target = urlInParentheses(text, labelEnd + 1);
  if (target) return { label, url: safeUrl(target.url), end: target.end };
  if (references.size === 0) return null;
  const reference = matchAt(/ ?\[([^[\]]*)\]/y, text, labelEnd + 1);
  const url = references.get((reference?.[1] || label).toLowerCase());
  return url ? { label, url, end: labelEnd + 1 + (reference?.[0].length ?? 0) } : null;
}

function embedAt(text, start) {
  const match = matchAt(/(img|youtube|webm)(?:(?<=img)\s?(\d{1,4}%?))?\s?(?=\()/iy, text, start);
  const target = match && urlInParentheses(text, start + match[0].length);
  if (!target) return null;
  const name = match[1].toLowerCase();
  const videoId = name === "youtube" && target.url.match(/(?:[?&]v=|^|\/)([\w-]{10,15})(?![\w-])/)?.[1];
  const url = name !== "youtube" && safeUrl(target.url);
  if (!videoId && !url) return null;
  const node = videoId ? { type: "youtube", videoId } : name === "webm" ? { type: "video", src: url, autoplay: true } : { type: "img", src: url, width: match[2] };
  return { node, end: target.end };
}

function tagAt(text, start) {
  const match = matchAt(/<(\/?)([a-z][a-z\d]*)((?:[^<>=]|=\s*(?:"[^"]*"|'[^']*'|(?=[^\s"'])))*)>/iy, text, start);
  const name = match?.[2].toLowerCase();
  if (!tags.has(name) && name !== "source" && name !== "pre") return null;
  const values = {};
  for (const [, attribute, double, single, bare] of match[3].matchAll(/([a-z]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/gi)) {
    values[attribute.toLowerCase()] ??= decodeEntities(double ?? single ?? bare ?? "");
  }
  return { name, closing: match[1] === "/", values, end: start + match[0].length };
}

// AniList centers text between ~~~ marks also inside of code blocks, and profiles depend on it
function parseCodeBlock(code) {
  const nodes = [];
  let position = 0;
  for (const { 0: match, 1: centered, index } of code.matchAll(/(?:(?<![^\n]) +)?~~~([^]*?)~~~(?: *(?:\n|$))?/g)) {
    if (index > position) nodes.push(code.slice(position, index));
    if (centered.trim()) nodes.push({ type: "codeCenter", children: [centered.trim()] });
    position = index + match.length;
  }
  if (position < code.length) nodes.push(code.slice(position));
  return nodes;
}

function createTagNode(name, values) {
  const [, type, attributes] = tags.get(name);
  const node = { type, children: [] };
  for (const attribute in attributes) node[attribute] = attributes[attribute](values[attribute]);
  return node;
}

function bareUrlAt(text, start) {
  let end = start + matchAt(/[^\s<\ue000\ue001]+/y, text, start)[0].length;
  const hasParenthesis = text.slice(start, end).includes("(");
  while (".,:;!?'\"*~".includes(text[end - 1]) || (text[end - 1] === ")" && !hasParenthesis)) end--;
  return text.slice(start, end);
}

function closeEntry(stack, index) {
  if (index > 0) stack.length = index;
}

// A tag that is closed inside a spoiler never closes the spoiler, so the end of the spoiler doesn't become visible
function closeMark(stack, mark) {
  const index = stack.findLastIndex(entry => entry.mark === mark || (entry.mark === "spoiler" && mark !== "spoiler"));
  if (stack[index]?.mark === mark) closeEntry(stack, index);
}

function blockParent(stack) {
  while (!stack.at(-1).block) stack.pop();
  return stack.at(-1).node;
}

function inlineParent(stack) {
  const top = stack.at(-1);
  if (!top.paragraphs) return top.node;
  const paragraph = { type: "p", children: [] };
  top.node.children.push(paragraph);
  stack.push({ mark: "paragraph", node: paragraph });
  return paragraph;
}

function parseInline(stack, text, { references, singleLineBreaks }) {
  const unclosedMarks = new Set();
  let plainText = "";
  let position = 0;

  const flush = () => {
    const top = stack.at(-1);
    if (top.paragraphs || top.structure) plainText = plainText.trimStart();
    if (plainText) inlineParent(stack).children.push(plainText);
    plainText = "";
  };
  const append = (node, block) => {
    flush();
    (block ? blockParent(stack) : inlineParent(stack)).children.push(node);
  };
  const open = (mark, node, entry = {}) => {
    append(node, entry.block && mark !== "spoiler");
    if (stack.length < maxDepth) stack.push({ mark, node, ...entry });
  };
  const close = mark => {
    flush();
    closeMark(stack, mark);
  };
  const isOpen = mark => stack.some(entry => entry.mark === mark);

  // Returns the index after the parsed syntax, or undefined when the token is plain text
  const parseToken = (token, i) => {
    const char = token[0];
    const top = stack.at(-1);

    if (char === "\\") {
      if (i + 1 >= text.length || text[i + 1] === "\n") return;
      plainText += text[i + 1];
      return i + 2;
    }
    if (char === "\n") {
      if (!singleLineBreaks) plainText += " ";
      else if (!top.structure && (!top.paragraphs || plainText.trim() !== "")) append({ type: "br" });
      return i + 1;
    }
    if (char === "&") {
      const entity = matchAt(/&#?\w{1,8};/y, text, i)?.[0];
      if (entity) plainText += decodeEntities(entity);
      return entity && i + entity.length;
    }
    if (char === "`") {
      const mark = matchAt(/`+/y, text, i)[0];
      const end = text.indexOf(mark, i + mark.length);
      if (end === -1) return;
      append({ type: "code", children: [restoreSpoilerMarks(text.slice(i + mark.length, end))] });
      return end + mark.length;
    }
    if (char === spoilerStart) {
      const label = matchAt(/\{([^{}<>\n]+)\} */y, text, i + 1);
      open("spoiler", { type: "spoiler", label: label?.[1], children: [] }, { block: true });
      return i + 1 + (label?.[0].length ?? 0);
    }
    if (char === spoilerEnd) {
      close("spoiler");
      return i + 1;
    }
    if (char === "<") {
      const url = matchAt(/<(https?:\/\/[^\s<>]+)>/iy, text, i);
      if (url) {
        append({ type: "a", href: url[1], children: [url[1]] });
        return i + url[0].length;
      }
      const tag = tagAt(text, i);
      if (!tag || tag.name === "pre") return;
      if (tag.name === "source") {
        const video = stack.findLast(entry => entry.mark === "<video")?.node;
        if (video) video.src ??= safeUrl(tag.values.src);
        return tag.end;
      }
      if (tag.closing) {
        close("<" + tag.name);
        return tag.end;
      }
      if (tag.name === "div" && tag.values.rel === "spoiler") {
        open("<div", { type: "spoiler", block: true, children: [] }, { block: true, paragraphs: true });
        return tag.end;
      }
      const [kind] = tags.get(tag.name);
      const node = createTagNode(tag.name, tag.values);
      const parentIndex = stack.findLastIndex(entry => entry.mark === "spoiler" || parents[tag.name]?.includes(entry.node.type));
      if (parents[tag.name] && stack[parentIndex]?.structure) {
        flush();
        stack.length = parentIndex + 1;
      }
      if (kind !== "void") open("<" + tag.name, node, { block: kind !== "inline", paragraphs: kind === "container", structure: kind === "structure" });
      else if (node.type !== "img" || node.src) append(node, node.type === "hr");
      return tag.end;
    }
    if (char === "!" || char === "[") {
      const image = char === "!";
      if (image && text[i + 1] !== "[") return;
      const link = linkAt(text, image ? i + 1 : i, references);
      if (!link || (image ? !link.url : isOpen("[") || isOpen("<a"))) return;
      if (image) append({ type: "img", src: link.url, alt: decodeEntities(link.label) });
      else {
        open("[", { type: "a", href: link.url, children: [] });
        parseInline(stack, link.label, { references, singleLineBreaks });
        close("[");
      }
      return link.end;
    }
    if (char === "@") {
      const name = !isWordCharacter(text[i - 1]) && matchAt(/[a-z\d]+/iy, text, i + 1)?.[0];
      if (!name || isOpen("[") || isOpen("<a")) return;
      append({ type: "mention", name });
      return i + 1 + name.length;
    }
    if (token.length > 2) {
      const embed = embedAt(text, i);
      if (embed) {
        append(embed.node);
        return embed.end;
      }
      if (!/^[hw]/i.test(token) || token.toLowerCase() === "webm" || isWordCharacter(text[i - 1]) || isOpen("[") || isOpen("<a")) return;
      const url = bareUrlAt(text, i);
      if (url.length <= token.length) return;
      const [, page, id] = url.match(/^https?:\/\/anilist\.co\/(anime|manga|character|staff|studio)\/(\d{1,9})(?:\/|$)/) ?? [];
      const href = /^www/i.test(token) ? "https://" + url : url;
      append(page ? { type: "card", entry: page === "anime" || page === "manga" ? "media" : page, id: Number(id), href } : { type: "a", href, children: [url] });
      return i + url.length;
    }
    if (text.startsWith("~~~", i)) {
      const block = Boolean(top.paragraphs || top.mark === "paragraph");
      if (isOpen("~~~")) close("~~~");
      else open("~~~", { type: "center", children: [] }, { block, paragraphs: block });
      return i + 3;
    }
    const length = matchAt(/([~*_])\1*/y, text, i)[0].length;
    const mark = length === 1 || (length % 2 === 1 && top.mark === char) ? char : char + char;
    const end = i + mark.length;
    const spaceAllowed = !spacedMarks.has(mark);
    if (isOpen(mark)) {
      if ((!spaceAllowed && isSpace(text[i - 1])) || (char === "_" && isWordCharacter(text[end]))) plainText += mark;
      else close(mark);
      return end;
    }
    let canOpen = emphases[mark] && (spaceAllowed || !isSpace(text[end])) && (char !== "_" || !isWordCharacter(text[i - 1])) && !unclosedMarks.has(mark);
    if (canOpen && !matchAt(closingMarks[mark], text, end + 1)) {
      unclosedMarks.add(mark);
      canOpen = false;
    }
    if (canOpen) open(mark, { type: emphases[mark], children: [] });
    else plainText += mark;
    return end;
  };

  while (position < text.length) {
    const match = matchAt(inlineToken, text, position);
    plainText += text.slice(position, match?.index);
    if (!match) break;
    const end = parseToken(match[0], match.index);
    if (!end) plainText += match[0][0];
    position = end || match.index + 1;
  }
  flush();
}

// Marks of spoilers that have several lines are moved to their own lines, with the quote marks and the indentation of the original line
function markSpoilers(text) {
  if (!text.includes("~!")) return text;
  const pairs = [];
  const openMarks = [];
  for (const { 0: mark, index } of text.matchAll(/~!|!~/g)) {
    if (mark === "~!") openMarks.push(index);
    else if (openMarks.length > 0) pairs.push([openMarks.pop(), index]);
  }
  const marks = [];
  for (const [start, end] of pairs) {
    const lineStart = text.lastIndexOf("\n", start) + 1;
    const block = text.slice(start, end).includes("\n");
    const prefix = block && text.slice(lineStart, start).match(/^(?:\s*(?:>|(?:[-*+]|\d+[.)])(?=\s)))*\s*/)[0].replace(/[^>\s]/g, " ");
    marks.push({ index: start, mark: spoilerStart, prefix }, { index: end, mark: spoilerEnd, prefix });
  }
  marks.sort((a, b) => a.index - b.index);
  let marked = "";
  let position = 0;
  for (const { index, mark, prefix } of marks) {
    marked += text.slice(position, index);
    position = index + 2;
    if (prefix === false) marked += mark;
    else {
      const label = mark === spoilerStart ? matchAt(/\s*\{[^{}<>\n]+\}/y, text, position)?.[0] ?? "" : "";
      marked += "\n" + prefix + mark + label.trim() + "\n" + prefix;
      position += label.length;
    }
  }
  return marked + text.slice(position);
}

const headingPattern = /^(#{1,6})(?!#) *(.*)$/;

function listMarkerAt(content) {
  const match = content.match(/^(?:[-*+]|(\d{1,9})[.)]) /);
  return match && { ordered: match[1] !== undefined, start: Number(match[1]), length: match[0].length };
}

const tableCells = line => {
  const row = line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return Array.from(row.matchAll(/(?:^|\|)((?:\\.|`[^`]*`|[^|])*)/g), match => match[1].trim());
};
const isTableDivider = line => line.includes("|") && /^\|?(?:\s*:?-+:?\s*(?:\||$))+$/.test(line);
const dividerAlign = cell => cell.endsWith(":") ? cell[0] === ":" ? "center" : "right" : cell[0] === ":" ? "left" : undefined;

/**
 * Parses everything that AniList supports, in every form that AniList and markdown allow, and some extra html (tables, details, etc.).
 *
 * @param {string} source
 * @param {boolean} [singleLineBreaks] Renders single line breaks like AniList does in activities, comments and profiles
 * @returns {(string | Object)[]} Nodes for `Markdown.scoped.jsx`
 */
export function parseLooseMarkdown(source, singleLineBreaks = true) {
  const references = new Map();
  const context = { references, singleLineBreaks };
  const root = { type: "root", children: [] };
  const stack = [{ mark: "root", node: root, block: true, paragraphs: true }];
  let paragraphLines = [];
  let rawBlock = null;
  let tableAligns = null;
  let afterBlankLine = false;

  const text = markSpoilers(source.replace(/[\r\ue000\ue001]/g, "").replaceAll("\t", "    ").replace(/<!--[^]*?(?:-->|$)/g, ""))
    .replace(/^ {0,3}\[([^[\]\n]+)\]: *<?(https?:\/\/[^\s<>]+)>?(?: +["'(].*)? *$/gim, (_, label, url) => {
      references.set(label.toLowerCase(), decodeEntities(url));
      return "";
    });

  const flushParagraph = () => {
    if (paragraphLines.length > 0) parseInline(stack, paragraphLines.join("\n"), context);
    paragraphLines = [];
    blockParent(stack);
  };
  const appendRawBlock = () => {
    while (rawBlock.lines.at(-1)?.trim() === "") rawBlock.lines.pop();
    blockParent(stack).children.push({ type: "pre", children: parseCodeBlock(restoreSpoilerMarks(rawBlock.lines.join("\n"))) });
    rawBlock = null;
  };
  const openBlock = (mark, type, entry) => {
    const node = { type, children: [], start: entry?.start };
    blockParent(stack).children.push(node);
    stack.push({ mark, node, block: true, ...entry });
  };
  const appendTextBlock = (type, content, align) => {
    openBlock("text-block", type);
    stack.at(-1).node.align = align;
    parseInline(stack, content, context);
    closeMark(stack, "text-block");
  };
  const appendTableRow = (type, cells) => {
    openBlock("table-row", "tr");
    for (let i = 0; i < tableAligns.length; i++) appendTextBlock(type, cells[i] ?? "", tableAligns[i]);
    closeMark(stack, "table-row");
  };
  // Lists and quotes outside of an open html tag, center or spoiler can't be closed or continued from the inside of it
  const contextIndex = () => stack.findLastIndex(entry => entry.paragraphs && entry.mark !== "quote" && entry.mark !== "item");
  const changeQuoteDepth = depth => {
    const outerDepth = stack.slice(0, contextIndex()).filter(entry => entry.mark === "quote").length;
    const currentDepth = () => stack.filter(entry => entry.mark === "quote").length;
    const targetDepth = Math.max(Math.min(depth, 20), outerDepth);
    if (currentDepth() !== targetDepth) flushParagraph();
    while (currentDepth() > targetDepth) closeMark(stack, "quote");
    while (currentDepth() < targetDepth) openBlock("quote", "blockquote", { paragraphs: true });
  };
  const closeLists = () => {
    const outerIndex = Math.max(contextIndex(), stack.findLastIndex(entry => entry.mark === "quote"));
    closeEntry(stack, stack.findIndex((entry, index) => index > outerIndex && entry.mark === "list"));
  };
  const openListItem = (indent, marker) => {
    for (let top = stack.at(-1); top.mark === "item" || top.mark === "list"; top = stack.at(-1)) {
      if (top.mark === "item" ? indent > top.indent : top.ordered === marker.ordered && indent >= top.minIndent) break;
      stack.pop();
    }
    const parent = stack.at(-1);
    if (parent.mark !== "list") openBlock("list", marker.ordered ? "ol" : "ul", { ordered: marker.ordered, start: marker.start, minIndent: parent.mark === "item" ? parent.indent + 1 : 0 });
    openBlock("item", "li", { paragraphs: true, indent });
  };

  for (const rawLine of text.split("\n")) {
    const quoteMarks = rawLine.match(/^(?: *> ?)*/)[0];
    const depth = quoteMarks.split(">").length - 1;
    const line = rawLine.slice(quoteMarks.length);
    const indent = line.search(/\S|$/);
    const content = line.trim();

    if (rawBlock?.end === "```") {
      if (content.startsWith("```")) appendRawBlock();
      else rawBlock.lines.push(line);
      continue;
    }
    if (rawBlock?.end === "</pre>") {
      const end = line.toLowerCase().indexOf("</pre>");
      rawBlock.lines.push(end === -1 ? line : line.slice(0, end));
      if (end !== -1) appendRawBlock();
      continue;
    }
    if (rawBlock && (content === "" || indent >= 4)) {
      rawBlock.lines.push(line.slice(4));
      continue;
    }
    if (rawBlock) appendRawBlock();

    if (tableAligns && content.includes("|")) {
      appendTableRow("td", tableCells(content));
      continue;
    }
    if (tableAligns) closeMark(stack, "table");
    tableAligns = null;

    if (content === "") {
      flushParagraph();
      changeQuoteDepth(depth);
      afterBlankLine = true;
      continue;
    }

    const spoiler = content[0] === spoilerStart && content.match(/^\ue000(?:\{([^{}<>\n]+)\})?$/);
    if (spoiler) {
      changeQuoteDepth(depth);
      flushParagraph();
      openBlock("spoiler", "spoiler", { paragraphs: true });
      Object.assign(stack.at(-1).node, { block: true, label: spoiler[1] });
      continue;
    }
    if (content === spoilerEnd) {
      flushParagraph();
      closeMark(stack, "spoiler");
      afterBlankLine = false;
      continue;
    }

    if (paragraphLines.at(-1)?.includes("|") && depth === stack.filter(entry => entry.mark === "quote").length && isTableDivider(content)) {
      const aligns = tableCells(content).map(dividerAlign);
      const headers = tableCells(paragraphLines.at(-1));
      if (aligns.length === headers.length) {
        paragraphLines.pop();
        flushParagraph();
        openBlock("table", "table");
        tableAligns = aligns;
        appendTableRow("th", headers);
        continue;
      }
    }

    const heading = content.match(headingPattern);
    const item = stack.findLast((entry, index) => entry.mark === "item" && index > contextIndex());
    const isSetext = paragraphLines.length > 0 && !item && depth === stack.filter(entry => entry.mark === "quote").length && /^(?:==+|--+)$/.test(content);
    const isRule = !isSetext && /^([-*_])(?: *\1){2,}$/.test(content);
    const listMarker = !isRule && listMarkerAt(line.trimStart());
    const isFence = content.startsWith("```");
    const preTag = /^<pre\b/i.test(content) && tagAt(content, 0);

    if (!listMarker && !(item && indent > item.indent) && (afterBlankLine || heading || isRule || isFence || preTag)) {
      flushParagraph();
      closeLists();
    }
    changeQuoteDepth(depth);
    afterBlankLine = false;

    if (isFence) {
      flushParagraph();
      const singleLineCode = content.match(/^```(.+)```$/)?.[1];
      rawBlock = { end: "```", lines: singleLineCode ? [singleLineCode] : [] };
      if (singleLineCode) appendRawBlock();
    } else if (preTag) {
      flushParagraph();
      const rest = content.slice(preTag.end);
      const end = rest.toLowerCase().indexOf("</pre>");
      rawBlock = { end: "</pre>", lines: rest ? [end === -1 ? rest : rest.slice(0, end)] : [] };
      if (end !== -1) appendRawBlock();
    } else if (indent >= 4 && paragraphLines.length === 0 && (stack.length === 1 || stack.at(-1).mark === "quote")) {
      rawBlock = { end: "indent", lines: [line.slice(4)] };
    } else if (heading) {
      flushParagraph();
      appendTextBlock("h" + heading[1].length, heading[2]);
    } else if (isSetext) {
      const headingText = paragraphLines.join("\n");
      paragraphLines = [];
      appendTextBlock(content[0] === "=" ? "h1" : "h2", headingText);
    } else if (isRule) {
      flushParagraph();
      blockParent(stack).children.push({ type: "hr" });
    } else if (listMarker) {
      flushParagraph();
      openListItem(indent, listMarker);
      const itemContent = content.slice(listMarker.length);
      const itemHeading = itemContent.match(headingPattern);
      if (itemHeading) appendTextBlock("h" + itemHeading[1].length, itemHeading[2]);
      else paragraphLines.push(itemContent);
    } else {
      paragraphLines.push(content);
    }
  }

  if (rawBlock) appendRawBlock();
  flushParagraph();
  return root.children;
}

import { Link } from "@/components/ui/Link.scoped.jsx";
import { children, createMemo } from "solid-js";
import { MediaCard } from "./media/MediaCard.scoped.jsx";
import { YoutubeEmbed } from "./YoutubeEmbed.scoped.jsx";
import { anilistMediaById } from "@/state/globalState.js";
import "./Markdown.scoped.css";

const entities = new Map(Object.entries({
  amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", lpar: "(", rpar: ")", lsqb: "[", rsqb: "]", tilde: "~",
  excl: "!", ast: "*", lowbar: "_", grave: "`", num: "#", hellip: "…", mdash: "—", ndash: "–", copy: "©", hearts: "♥",
}));
const emphasisTags = new Map([["**", () => <strong />], ["__", () => <strong />], ["~~", () => <del />], ["*", () => <em />], ["_", () => <em />]]);
const alignments = new Set(["left", "center", "right", "justify"]);

const createLink = href => children(() => <Link scoped class="link" external href={href} />)();
const createImage = (src, alt, width) => <img src={src} alt={alt} width={width} />;
const alignClass = attributes => alignments.has(attributes.align?.toLowerCase()) ? "align-" + attributes.align.toLowerCase() : undefined;

// "inline" and "block" tags wrap text, "container" tags wrap paragraphs, "empty" and "rule" tags have no content
const htmlTags = new Map(Object.entries({
  i: ["inline", () => <em />], em: ["inline", () => <em />], b: ["inline", () => <strong />], strong: ["inline", () => <strong />],
  del: ["inline", () => <del />], strike: ["inline", () => <del />], u: ["inline", () => <span class="underline" />], code: ["inline", () => <code />],
  s: ["inline", () => <s />], ins: ["inline", () => <ins />], span: ["inline", () => <span />], font: ["inline", () => <span />], mark: ["inline", () => <mark />],
  small: ["inline", () => <small />], big: ["inline", () => <span class="big" />], sup: ["inline", () => <sup />], sub: ["inline", () => <sub />], kbd: ["inline", () => <kbd />],
  a: ["inline", attributes => createLink(isSafeUrl(attributes.href) ? attributes.href : undefined)],
  br: ["empty", () => <br />],
  img: ["empty", attributes => isSafeUrl(attributes.src) && createImage(attributes.src, attributes.alt || "", isWidth(attributes.width) ? attributes.width : undefined)],
  hr: ["rule", () => <hr />],
  center: ["container", () => <div class="align-center" />],
  div: ["container", attributes => { const className = alignClass(attributes); return <div class={className} />; }],
  blockquote: ["container", () => <blockquote />],
  p: ["block", attributes => { const className = alignClass(attributes); return <p class={className} />; }],
  h1: ["block", () => <h1 />], h2: ["block", () => <h2 />], h3: ["block", () => <h3 />], h4: ["block", () => <h4 />], h5: ["block", () => <h5 />], h6: ["block", () => <h6 />],
  ul: ["block", () => <ul />], ol: ["block", () => <ol />], li: ["block", () => <li />],
}));

const isWhitespace = char => char === undefined || char === " " || char === "\n";
const isDigit = char => char >= "0" && char <= "9";
const isWordCharacter = char => char !== undefined && (char.toLowerCase() !== char.toUpperCase() || isDigit(char));
const isSafeUrl = (url = "") => url.startsWith("https://") || url.startsWith("http://");

function isWidth(value = "") {
  const digits = value.endsWith("%") ? value.slice(0, -1) : value;
  return digits !== "" && digits.length < 5 && [...digits].every(isDigit);
}

function entityAt(text, start) {
  const end = text.indexOf(";", start);
  const name = text.slice(start + 1, end);
  if (end === -1 || name.length > 9) return null;
  if (name[0] !== "#") return entities.has(name) ? { value: entities.get(name), end: end + 1 } : null;
  const hex = name[1] === "x" || name[1] === "X";
  const digits = name.slice(hex ? 2 : 1).toLowerCase();
  if (digits === "" || ![...digits].every(char => isDigit(char) || (hex && char >= "a" && char <= "f"))) return null;
  const codePoint = Number.parseInt(digits, hex ? 16 : 10);
  return codePoint > 0 && codePoint <= 0x10ffff ? { value: String.fromCodePoint(codePoint), end: end + 1 } : null;
}

function decodeEntities(text) {
  let decoded = "";
  for (let i = 0; i < text.length; i++) {
    const entity = text[i] === "&" && entityAt(text, i);
    decoded += entity ? entity.value : text[i];
    if (entity) i = entity.end - 1;
  }
  return decoded;
}

function closingParenthesis(text, open) {
  let depth = 0;
  for (let i = open; i < text.length && text[i] !== "\n"; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

function linkAt(text, start) {
  let depth = 0;
  let textEnd = start;
  for (; textEnd < text.length; textEnd++) {
    if (text[textEnd] === "\\") textEnd++;
    else if (text[textEnd] === "[") depth++;
    else if (text[textEnd] === "]" && --depth === 0) break;
  }
  const urlEnd = text[textEnd + 1] === "(" ? closingParenthesis(text, textEnd + 1) : -1;
  if (urlEnd === -1) return null;
  const url = decodeEntities(text.slice(textEnd + 2, urlEnd).trim());
  return { textEnd, urlEnd, url: isSafeUrl(url) ? url : undefined };
}

function mentionAt(text, start) {
  let end = start + 1;
  while (isWordCharacter(text[end])) end++;
  return end > start + 1 ? text.slice(start + 1, end) : null;
}

function tagAt(text, start) {
  let i = start + 1;
  const closing = text[i] === "/";
  if (closing) i++;
  let name = "";
  while (isWordCharacter(text[i])) name += text[i++].toLowerCase();
  const attributes = {};
  while (name && i < text.length && text[i] !== ">") {
    let attributeName = "";
    while (i < text.length && !isWhitespace(text[i]) && !"=>/".includes(text[i])) attributeName += text[i++].toLowerCase();
    let value = "";
    if (text[i] === "=") {
      const quote = text[++i] === "\"" || text[i] === "'" ? text[i++] : null;
      while (i < text.length && (quote ? text[i] !== quote : !isWhitespace(text[i]) && text[i] !== ">")) value += text[i++];
      if (quote) i++;
    }
    if (attributeName) attributes[attributeName] = decodeEntities(value);
    else i++;
  }
  return name && i < text.length ? { name, closing, attributes, end: i + 1 } : null;
}

function bareUrlEnd(text, start) {
  let end = start;
  while (end < text.length && !isWhitespace(text[end]) && text[end] !== "<") end++;
  while (".,:;!?'\"".includes(text[end - 1]) || (text[end - 1] === ")" && !text.slice(start, end).includes("("))) end--;
  return end;
}

function anilistMediaId(url) {
  const prefix = ["https://anilist.co/anime/", "https://anilist.co/manga/"].find(prefix => url.startsWith(prefix));
  let end = prefix?.length;
  while (prefix && isDigit(url[end])) end++;
  return prefix && end > prefix.length && (url[end] === undefined || url[end] === "/") ? Number(url.slice(prefix.length, end)) : null;
}

function createEmbed(text, start) {
  let nameEnd = start;
  const readName = () => {
    while (isWordCharacter(text[nameEnd]) || text[nameEnd] === "%") nameEnd++;
  };
  readName();
  if (isWhitespace(text[nameEnd]) && isDigit(text[nameEnd + 1])) {
    nameEnd++;
    readName();
  }
  let open = nameEnd;
  while (text[open] === " ") open++;
  const end = text[open] === "(" ? closingParenthesis(text, open) : -1;
  const name = text.slice(start, nameEnd).toLowerCase();
  const url = decodeEntities(text.slice(open + 1, end).trim());
  if (end === -1) return null;
  if (name === "youtube") {
    const idStart = url.includes("v=") ? url.indexOf("v=") + 2 : url.lastIndexOf("/") + 1;
    let idEnd = idStart;
    while (isWordCharacter(url[idEnd]) || url[idEnd] === "-" || url[idEnd] === "_") idEnd++;
    const videoId = url.slice(idStart, idEnd);
    return idEnd > idStart && { node: <span class="youtube"><YoutubeEmbed videoId={videoId} /></span>, end: end + 1 };
  }
  if (!isSafeUrl(url)) return null;
  if (name === "webm") {
    const video = <video src={url} muted autoplay loop controls playsinline />;
    video.muted = true;
    return { node: video, end: end + 1 };
  }
  const width = name.slice(3).trim();
  return name.startsWith("img") && (width === "" || isWidth(width)) && { node: createImage(url, "", width || undefined), end: end + 1 };
}

function closeTo(stack, mark) {
  const index = stack.findLastIndex(entry => entry.mark === mark);
  if (index > 0) stack.length = index;
}

function blockTarget(stack) {
  while (!stack.at(-1).block) stack.pop();
  return stack.at(-1).node;
}

function inlineTarget(stack) {
  const top = stack.at(-1);
  if (!top.paragraphs) return top.node;
  const paragraph = <p />;
  top.node.append(paragraph);
  stack.push({ mark: "p", node: paragraph });
  return paragraph;
}

function appendInline(stack, text, singleLineBreaks) {
  let plainText = "";
  const flush = () => {
    if (stack.at(-1).paragraphs) plainText = plainText.trimStart();
    if (plainText) inlineTarget(stack).append(plainText);
    plainText = "";
  };
  const append = (node, block) => {
    flush();
    (block ? blockTarget(stack) : inlineTarget(stack)).append(node);
  };
  const open = (mark, node, entry = {}) => {
    append(node, entry.block);
    stack.push({ mark, node, ...entry });
  };
  const close = mark => {
    flush();
    closeTo(stack, mark);
  };
  const appendUrl = url => {
    const link = createLink(url);
    link.append(url);
    append(link);
  };
  const isOpen = mark => stack.some(entry => entry.mark === mark);

  for (let i = 0; i < text.length;) {
    const char = text[i];
    const top = stack.at(-1);
    const wordStart = !isWordCharacter(text[i - 1]);
    const insideLink = isOpen("[") || isOpen("<a");
    const insideInline = !top.paragraphs && top.mark !== "p";
    const closingLink = stack.find(entry => entry.closeAt === i);
    const tag = char === "<" && tagAt(text, i);
    const tagKind = tag && htmlTags.get(tag.name)?.[0];
    const angleUrl = tag && text.slice(i + 1, tag.end - 1);
    const entity = char === "&" && entityAt(text, i);
    const image = text.startsWith("![", i) && linkAt(text, i + 1);
    const link = char === "[" && linkAt(text, i);
    const embed = "iywIYW".includes(char) && createEmbed(text, i);
    const bareUrl = wordStart && !insideLink && isSafeUrl(text.slice(i, i + 8)) && text.slice(i, bareUrlEnd(text, i));
    const mention = char === "@" && wordStart && !insideLink && mentionAt(text, i);
    const emphasis = [text.slice(i, i + 2), char].find(mark => emphasisTags.has(mark));

    if (char === "\\" && i + 1 < text.length && text[i + 1] !== "\n") {
      plainText += text[i + 1];
      i += 2;
    } else if (char === "\n") {
      if (singleLineBreaks && (!top.paragraphs || plainText.trim() !== "")) append(<br />);
      else plainText += " ";
      i++;
    } else if (closingLink) {
      close(closingLink.mark);
      i = closingLink.resumeAt;
    } else if (top.emphasis && text.startsWith(top.mark, i) && !isWhitespace(text[i - 1]) && !(top.mark[0] === "_" && isWordCharacter(text[i + top.mark.length]))) {
      close(top.mark);
      i += top.mark.length;
    } else if (entity) {
      plainText += entity.value;
      i = entity.end;
    } else if (tag && !insideLink && isSafeUrl(angleUrl) && !angleUrl.includes(" ")) {
      appendUrl(angleUrl);
      i = tag.end;
    } else if (tag && tag.name === "div" && tag.attributes.rel === "spoiler" && !tag.closing) {
      const content = <div class="text" />;
      open("<div", <details class="spoiler block"><summary>{content}</summary></details>, { node: content, block: true, paragraphs: true });
      i = tag.end;
    } else if (tagKind) {
      const node = !tag.closing && htmlTags.get(tag.name)[1](tag.attributes);
      if (tag.closing && isOpen("<" + tag.name)) close("<" + tag.name);
      else if (node && (tagKind === "empty" || tagKind === "rule")) append(node, tagKind === "rule");
      else if (node) open("<" + tag.name, node, { block: tagKind !== "inline", paragraphs: tagKind === "container" });
      i = tag.end;
    } else if (char === "`" && text.indexOf("`", i + 1) !== -1) {
      const end = text.indexOf("`", i + 1);
      const code = text.slice(i + 1, end);
      append(<code>{code}</code>);
      i = end + 1;
    } else if (text.startsWith("~~~", i)) {
      if (isOpen("~~~")) close("~~~");
      else open("~~~", <div class="align-center" />, { block: !insideInline, paragraphs: !insideInline });
      i += 3;
    } else if (text.startsWith("~!", i) && !isOpen("~!") && text.indexOf("!~", i + 2) !== -1) {
      const content = <span class="text" />;
      open("~!", <details class="spoiler"><summary>{content}</summary></details>, { node: content });
      i += 2;
    } else if (text.startsWith("!~", i) && isOpen("~!")) {
      close("~!");
      i += 2;
    } else if (image?.url) {
      append(createImage(image.url, decodeEntities(text.slice(i + 2, image.textEnd))));
      i = image.urlEnd + 1;
    } else if (link) {
      open("[", createLink(link.url), { closeAt: link.textEnd, resumeAt: link.urlEnd + 1 });
      i++;
    } else if (embed) {
      append(embed.node);
      i = embed.end;
    } else if (bareUrl) {
      const mediaId = anilistMediaId(bareUrl);
      if (mediaId) append(<span class="media-card"><MediaCard scoped class="media-card" media={anilistMediaById[mediaId]?.data} modified={anilistMediaById[mediaId]?.modified} hoverCard /></span>);
      else appendUrl(bareUrl);
      i += bareUrl.length;
    } else if (mention) {
      append(children(() => <Link scoped class="link" href={"/user/" + mention}>{"@" + mention}</Link>)());
      i += mention.length + 1;
    } else if (emphasis) {
      const canOpen = !isWhitespace(text[i + emphasis.length]) && (emphasis[0] !== "_" || wordStart) && !isOpen(emphasis);
      if (canOpen && text.indexOf(emphasis, i + emphasis.length + 1) !== -1) open(emphasis, emphasisTags.get(emphasis)(), { emphasis: true });
      else plainText += emphasis;
      i += emphasis.length;
    } else {
      plainText += char;
      i++;
    }
  }
  flush();
}

function listMarkerAt(content) {
  if ("-*+".includes(content[0]) && content[1] === " ") return { ordered: false, textStart: 2 };
  let digits = 0;
  while (isDigit(content[digits])) digits++;
  const ordered = digits > 0 && digits < 10 && (content[digits] === "." || content[digits] === ")") && content[digits + 1] === " ";
  return ordered ? { ordered, start: Number.parseInt(content, 10), textStart: digits + 2 } : null;
}

function parseMarkdown(root, text, singleLineBreaks) {
  const stack = [{ mark: "root", node: root, block: true, paragraphs: true }];
  let paragraphLines = [];
  let rawBlock = null;
  let afterBlankLine = false;

  const quoteDepth = () => stack.filter(entry => entry.mark === "md-quote").length;
  const flushParagraph = () => {
    if (paragraphLines.length > 0) appendInline(stack, paragraphLines.join("\n"), singleLineBreaks);
    paragraphLines = [];
    blockTarget(stack);
  };
  const appendRawBlock = () => {
    while (rawBlock.lines.at(-1)?.trim() === "") rawBlock.lines.pop();
    const code = rawBlock.lines.join("\n");
    blockTarget(stack).append(<pre>{code}</pre>);
    rawBlock = null;
  };
  const appendHeading = (level, content) => {
    const heading = htmlTags.get("h" + level)[1]();
    blockTarget(stack).append(heading);
    stack.push({ mark: "md-heading", node: heading, block: true });
    appendInline(stack, content, singleLineBreaks);
    closeTo(stack, "md-heading");
  };
  const changeQuoteDepth = depth => {
    if (quoteDepth() !== depth) flushParagraph();
    while (quoteDepth() > depth) closeTo(stack, "md-quote");
    while (quoteDepth() < depth) {
      const quote = <blockquote />;
      blockTarget(stack).append(quote);
      stack.push({ mark: "md-quote", node: quote, block: true, paragraphs: true });
    }
  };
  const closeLists = () => {
    const quoteIndex = stack.findLastIndex(entry => entry.mark === "md-quote");
    const listIndex = stack.findIndex((entry, index) => index > quoteIndex && entry.mark === "md-list");
    if (listIndex !== -1) stack.length = listIndex;
  };
  const openListItem = (indent, marker) => {
    for (let top = stack.at(-1); top.mark === "md-item" || top.mark === "md-list"; top = stack.at(-1)) {
      if (top.mark === "md-item" ? indent > top.indent : top.ordered === marker.ordered && indent >= top.minIndent) break;
      stack.pop();
    }
    if (stack.at(-1).mark !== "md-list") {
      const parent = stack.at(-1);
      const start = marker.start;
      const list = marker.ordered ? <ol start={start} /> : <ul />;
      parent.node.append(list);
      stack.push({ mark: "md-list", node: list, block: true, ordered: marker.ordered, minIndent: parent.mark === "md-item" ? parent.indent + 1 : 0 });
    }
    const item = <li />;
    stack.at(-1).node.append(item);
    stack.push({ mark: "md-item", node: item, block: true, paragraphs: true, indent });
  };

  for (const rawLine of text.replaceAll("\r", "").replaceAll("\t", "    ").split("\n")) {
    let position = 0;
    let depth = 0;
    for (let next = 0; ; next = position) {
      while (rawLine[next] === " ") next++;
      if (rawLine[next] !== ">") break;
      depth++;
      position = rawLine[next + 1] === " " ? next + 2 : next + 1;
    }
    const line = rawLine.slice(position);
    const indent = line.length - line.trimStart().length;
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
      rawBlock.lines.push(line.slice(Math.min(indent, 4)));
      continue;
    }
    if (rawBlock) appendRawBlock();
    if (content === "") {
      flushParagraph();
      changeQuoteDepth(depth);
      afterBlankLine = true;
      continue;
    }

    let level = 0;
    while (content[level] === "#") level++;
    if (level > 6) level = 0;
    const isSetext = paragraphLines.length > 0 && stack.at(-1).mark !== "md-item" && depth === quoteDepth() && content.length > 1 && "=-".includes(content[0]) && [...content].every(char => char === content[0]);
    const ruleMarks = [...content].filter(char => char !== " ");
    const isRule = !isSetext && ruleMarks.length >= 3 && "-*_".includes(content[0]) && ruleMarks.every(char => char === content[0]);
    const listMarker = !isRule && listMarkerAt(content);
    const preTag = content[0] === "<" && tagAt(content, 0);
    const isPre = preTag && preTag.name === "pre" && !preTag.closing;
    const isFence = content.startsWith("```");
    const item = stack.findLast(entry => entry.mark === "md-item");

    if (!listMarker && !(item && indent > item.indent) && (afterBlankLine || level > 0 || isRule || isFence || isPre)) {
      flushParagraph();
      closeLists();
    }
    changeQuoteDepth(depth);
    afterBlankLine = false;

    if (isFence || isPre) {
      flushParagraph();
      const rest = isPre ? content.slice(preTag.end) : "";
      const end = rest.toLowerCase().indexOf("</pre>");
      rawBlock = { end: isFence ? "```" : "</pre>", lines: rest ? [end === -1 ? rest : rest.slice(0, end)] : [] };
      if (end !== -1) appendRawBlock();
    } else if (indent >= 4 && paragraphLines.length === 0 && !item) {
      rawBlock = { end: "indent", lines: [line.slice(4)] };
    } else if (level > 0) {
      flushParagraph();
      appendHeading(level, content.slice(level).trim());
    } else if (isSetext) {
      const headingText = paragraphLines.join("\n");
      paragraphLines = [];
      appendHeading(content[0] === "=" ? 1 : 2, headingText);
    } else if (isRule) {
      flushParagraph();
      blockTarget(stack).append(<hr />);
    } else if (listMarker) {
      flushParagraph();
      openListItem(indent, listMarker);
      paragraphLines.push(content.slice(listMarker.textStart));
    } else {
      paragraphLines.push(content);
    }
  }

  if (rawBlock) appendRawBlock();
  flushParagraph();
}

export function Markdown(props) {
  const text = createMemo(() => props.text || "");
  const content = createMemo(() => {
    const root = <div data-scope-root class="markdown" />;
    parseMarkdown(root, text(), props.singleLineBreaks ?? true);
    return root;
  });

  return <>{content()}</>;
}

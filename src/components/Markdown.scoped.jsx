import { createMemo } from "solid-js";
import "./Markdown.scoped.css";

const alignments = new Set(["left", "center", "right", "justify"]);

const namedEntities = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", "\""],
  ["apos", "'"],
  ["nbsp", " "],
  ["lpar", "("],
  ["rpar", ")"],
  ["lsqb", "["],
  ["rsqb", "]"],
  ["tilde", "~"],
  ["excl", "!"],
  ["ast", "*"],
  ["lowbar", "_"],
  ["grave", "`"],
  ["num", "#"],
  ["hellip", "…"],
  ["mdash", "—"],
  ["ndash", "–"],
  ["copy", "©"],
  ["hearts", "♥"],
]);

const emphasisMarks = [
  ["**", () => <strong />],
  ["__", () => <strong />],
  ["~~", () => <del />],
  ["*", () => <em />],
  ["_", () => <em />],
];

function createLink(href) {
  return <a href={href} target="_blank" rel="noopener noreferrer" />;
}

function createImage(src, alt, width) {
  return <img src={src} alt={alt} width={width} />;
}

function alignClass(attributes) {
  const align = attributes.align?.toLowerCase();
  return alignments.has(align) ? "align-" + align : undefined;
}

const htmlTags = new Map([
  ["i", { create: () => <em /> }],
  ["em", { create: () => <em /> }],
  ["b", { create: () => <strong /> }],
  ["strong", { create: () => <strong /> }],
  ["del", { create: () => <del /> }],
  ["strike", { create: () => <del /> }],
  ["code", { create: () => <code /> }],
  ["a", { create: (attributes) => createLink(isSafeUrl(attributes.href) ? attributes.href : undefined) }],
  ["br", { empty: true, create: () => <br /> }],
  ["img", { empty: true, create: (attributes) => isSafeUrl(attributes.src) ? createImage(attributes.src, attributes.alt || "", Number.parseInt(attributes.width, 10) || undefined) : null }],
  ["hr", { empty: true, block: true, create: () => <hr /> }],
  ["center", { block: true, paragraphs: true, create: () => <div class="align-center" /> }],
  ["div", { block: true, paragraphs: true, create: (attributes) => { const className = alignClass(attributes); return <div class={className} />; } }],
  ["blockquote", { block: true, paragraphs: true, create: () => <blockquote /> }],
  ["p", { block: true, create: (attributes) => { const className = alignClass(attributes); return <p class={className} />; } }],
  ["h1", { block: true, create: () => <h1 /> }],
  ["h2", { block: true, create: () => <h2 /> }],
  ["h3", { block: true, create: () => <h3 /> }],
  ["h4", { block: true, create: () => <h4 /> }],
  ["h5", { block: true, create: () => <h5 /> }],
  ["ul", { block: true, create: () => <ul /> }],
  ["ol", { block: true, create: () => <ol /> }],
  ["li", { block: true, create: () => <li /> }],
]);

function isWhitespace(char) {
  return char === undefined || char === " " || char === "\t" || char === "\n";
}

function isWordCharacter(char) {
  return char !== undefined && (char.toLowerCase() !== char.toUpperCase() || (char >= "0" && char <= "9"));
}

function isDigit(char) {
  return char >= "0" && char <= "9";
}

function isSafeUrl(url = "") {
  return url.startsWith("https://") || url.startsWith("http://");
}

function entityAt(text, start) {
  const end = text.indexOf(";", start);
  if (end === -1 || end - start > 10) return null;
  const name = text.slice(start + 1, end);
  if (name[0] !== "#") return namedEntities.has(name) ? { value: namedEntities.get(name), end: end + 1 } : null;

  const hex = name[1] === "x" || name[1] === "X";
  const digits = name.slice(hex ? 2 : 1).toLowerCase();
  if (digits === "") return null;
  for (const char of digits) {
    if (!isDigit(char) && !(hex && char >= "a" && char <= "f")) return null;
  }
  const codePoint = Number.parseInt(digits, hex ? 16 : 10);
  return codePoint > 0 && codePoint <= 0x10ffff ? { value: String.fromCodePoint(codePoint), end: end + 1 } : null;
}

function decodeEntities(value) {
  let decoded = "";
  for (let i = 0; i < value.length; i++) {
    const entity = value[i] === "&" ? entityAt(value, i) : null;
    if (entity) {
      decoded += entity.value;
      i = entity.end - 1;
    } else {
      decoded += value[i];
    }
  }
  return decoded;
}

function matchingBracketIndex(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === "[") depth++;
    else if (text[i] === "]" && --depth === 0) return i;
  }
  return -1;
}

function linkAt(text, openIndex) {
  const textEnd = matchingBracketIndex(text, openIndex);
  if (textEnd === -1 || text[textEnd + 1] !== "(") return null;
  const urlEnd = text.indexOf(")", textEnd);
  if (urlEnd === -1) return null;
  const url = decodeEntities(text.slice(textEnd + 2, urlEnd).trim());
  return isSafeUrl(url) ? { textEnd, urlEnd, url } : null;
}

function bareUrlEnd(text, start) {
  let end = start;
  while (end < text.length && !isWhitespace(text[end]) && text[end] !== "<") end++;
  while (".,:;!?'\"".includes(text[end - 1]) || (text[end - 1] === ")" && !text.slice(start, end).includes("("))) end--;
  return end;
}

function tagAt(text, start) {
  let i = start + 1;
  const closing = text[i] === "/";
  if (closing) i++;
  let name = "";
  while (isWordCharacter(text[i])) name += text[i++].toLowerCase();
  if (!name) return null;

  const attributes = {};
  while (i < text.length && text[i] !== ">") {
    if (isWhitespace(text[i]) || text[i] === "/") {
      i++;
      continue;
    }
    let attributeName = "";
    while (i < text.length && !isWhitespace(text[i]) && text[i] !== "=" && text[i] !== ">" && text[i] !== "/") attributeName += text[i++].toLowerCase();
    let value = "";
    if (text[i] === "=") {
      i++;
      const quote = text[i] === "\"" || text[i] === "'" ? text[i++] : null;
      while (i < text.length && (quote ? text[i] !== quote : !isWhitespace(text[i]) && text[i] !== ">")) value += text[i++];
      if (quote) i++;
    }
    attributes[attributeName] = decodeEntities(value);
  }
  return i < text.length ? { name, closing, attributes, end: i + 1 } : null;
}

function functionCallAt(text, start) {
  let i = start;
  while (isWordCharacter(text[i]) || text[i] === "%") i++;
  if (i === start || text[i] !== "(") return null;
  const end = text.indexOf(")", i);
  if (end === -1) return null;
  return { name: text.slice(start, i).toLowerCase(), argument: decodeEntities(text.slice(i + 1, end).trim()), end: end + 1 };
}

function youtubeId(argument) {
  let id = argument;
  for (const marker of ["v=", "youtu.be/", "/embed/", "/shorts/"]) {
    const index = argument.indexOf(marker);
    if (index !== -1) {
      id = argument.slice(index + marker.length);
      break;
    }
  }
  let end = 0;
  while (end < id.length && (isWordCharacter(id[end]) || id[end] === "-" || id[end] === "_")) end++;
  return encodeURIComponent(id.slice(0, end));
}

function createEmbed({ name, argument }) {
  if (name === "youtube") {
    const id = youtubeId(argument);
    if (!id) return null;
    const src = "https://www.youtube.com/embed/" + id;
    return <iframe class="youtube" src={src} loading="lazy" allowfullscreen />;
  }
  if (!isSafeUrl(argument)) return null;
  if (name === "webm") {
    const video = <video src={argument} muted autoplay loop controls playsinline />;
    video.muted = true;
    return video;
  }
  if (!name.startsWith("img")) return null;

  const width = name.slice(3);
  const digits = width.endsWith("%") ? width.slice(0, -1) : width;
  for (const char of digits) {
    if (!isDigit(char)) return null;
  }
  return createImage(argument, "", width || undefined);
}

function closeInline(stack) {
  while (!stack.at(-1).block) stack.pop();
}

function closeTo(stack, mark) {
  const index = stack.findLastIndex(entry => entry.mark === mark);
  if (index > 0) stack.length = index;
}

function blockTarget(stack) {
  closeInline(stack);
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
  let i = 0;

  const hasInlineContent = () => !stack.at(-1).paragraphs || plainText.trim() !== "";
  const flush = () => {
    if (stack.at(-1).paragraphs) plainText = plainText.trimStart();
    if (plainText) inlineTarget(stack).append(plainText);
    plainText = "";
  };
  const appendNode = (element) => {
    flush();
    inlineTarget(stack).append(element);
  };
  const open = (mark, element, entry = {}) => {
    flush();
    (entry.block ? blockTarget(stack) : inlineTarget(stack)).append(element);
    stack.push({ mark, node: element, ...entry });
  };
  const close = (mark) => {
    flush();
    closeTo(stack, mark);
  };
  const isOpen = (mark) => stack.some(entry => entry.mark === mark);

  main: while (i < text.length) {
    const char = text[i];
    const top = stack.at(-1);
    const wordStart = !isWordCharacter(text[i - 1]);
    const closingLink = stack.find(entry => entry.closeAt === i);
    const tag = char === "<" ? tagAt(text, i) : null;
    const tagDefinition = tag && htmlTags.get(tag.name);
    const angleUrl = tag ? text.slice(i + 1, tag.end - 1) : "";
    const entity = char === "&" ? entityAt(text, i) : null;
    const image = text.startsWith("![", i) ? linkAt(text, i + 1) : null;
    const link = char === "[" ? linkAt(text, i) : null;
    const call = wordStart && isWordCharacter(char) ? functionCallAt(text, i) : null;
    const embed = call && createEmbed(call);
    const insideLink = isOpen("[") || isOpen("<a");

    if (char === "\\" && i + 1 < text.length && text[i + 1] !== "\n") {
      plainText += text[i + 1];
      i += 2;
    } else if (char === "\n") {
      if (singleLineBreaks && hasInlineContent()) appendNode(<br />);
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
      open("<a", createLink(angleUrl));
      plainText = angleUrl;
      close("<a");
      i = tag.end;
    } else if (tag?.name === "div" && tag.attributes.rel === "spoiler" && !tag.closing) {
      const content = <div class="text" />;
      open("<div", <details class="spoiler block"><summary>{content}</summary></details>, { node: content, block: true, paragraphs: true });
      i = tag.end;
    } else if (tagDefinition) {
      if (tag.closing) {
        if (!tagDefinition.empty && isOpen("<" + tag.name)) close("<" + tag.name);
      } else if (tagDefinition.empty) {
        const element = tagDefinition.create(tag.attributes);
        if (element && tagDefinition.block) {
          flush();
          blockTarget(stack).append(element);
        } else if (element) {
          appendNode(element);
        }
      } else {
        open("<" + tag.name, tagDefinition.create(tag.attributes), { block: tagDefinition.block, paragraphs: tagDefinition.paragraphs });
      }
      i = tag.end;
    } else if (char === "`" && text.indexOf("`", i + 1) !== -1) {
      const end = text.indexOf("`", i + 1);
      open("`", <code />);
      plainText = text.slice(i + 1, end);
      close("`");
      i = end + 1;
    } else if (text.startsWith("~~~", i)) {
      if (isOpen("~~~")) close("~~~");
      else open("~~~", <div class="align-center" />, { block: true, paragraphs: true });
      i += 3;
    } else if (text.startsWith("~!", i) && !isOpen("~!") && text.indexOf("!~", i + 2) !== -1) {
      const content = <span class="text" />;
      open("~!", <details class="spoiler"><summary>{content}</summary></details>, { node: content });
      i += 2;
    } else if (text.startsWith("!~", i) && isOpen("~!")) {
      close("~!");
      i += 2;
    } else if (image) {
      const alt = decodeEntities(text.slice(i + 2, image.textEnd));
      appendNode(createImage(image.url, alt));
      i = image.urlEnd + 1;
    } else if (link) {
      open("[", createLink(link.url), { closeAt: link.textEnd, resumeAt: link.urlEnd + 1 });
      i++;
    } else if (embed) {
      appendNode(embed);
      i = call.end;
    } else if (wordStart && !insideLink && (text.startsWith("https://", i) || text.startsWith("http://", i))) {
      const end = bareUrlEnd(text, i);
      const href = text.slice(i, end);
      open("<a", createLink(href));
      plainText = href;
      close("<a");
      i = end;
    } else {
      for (const [mark, createElement] of emphasisMarks) {
        if (!text.startsWith(mark, i)) continue;
        const canOpen = !isWhitespace(text[i + mark.length]) && !(mark[0] === "_" && !wordStart);
        if (canOpen && !isOpen(mark) && text.indexOf(mark, i + mark.length + 1) !== -1) {
          open(mark, createElement(), { emphasis: true });
        } else {
          plainText += mark;
        }
        i += mark.length;
        continue main;
      }
      plainText += char;
      i++;
    }
  }
  flush();
}

function headingLevel(content) {
  let level = 0;
  while (content[level] === "#") level++;
  return level <= 5 && (content[level] === " " || content.length === level) ? level : 0;
}

function isHorizontalRule(content) {
  let count = 0;
  for (const char of content) {
    if (char === content[0]) count++;
    else if (char !== " ") return false;
  }
  return count >= 3 && (content[0] === "-" || content[0] === "*" || content[0] === "_");
}

function isSetextUnderline(content) {
  if (content.length < 2 || (content[0] !== "=" && content[0] !== "-")) return false;
  for (const char of content) {
    if (char !== content[0]) return false;
  }
  return true;
}

function listMarkerAt(content) {
  if ((content[0] === "-" || content[0] === "*" || content[0] === "+") && content[1] === " ") return { ordered: false, textStart: 2 };
  let digits = 0;
  while (isDigit(content[digits])) digits++;
  if (digits > 0 && digits < 10 && (content[digits] === "." || content[digits] === ")") && content[digits + 1] === " ") {
    return { ordered: true, start: Number.parseInt(content, 10), textStart: digits + 2 };
  }
  return null;
}

function parseMarkdown(root, text, singleLineBreaks) {
  const stack = [{ mark: "root", node: root, block: true, paragraphs: true }];
  let paragraphLines = [];
  let rawBlock = null;
  let afterBlankLine = false;

  const flushParagraph = () => {
    if (paragraphLines.length > 0) appendInline(stack, paragraphLines.join("\n"), singleLineBreaks);
    paragraphLines = [];
    closeInline(stack);
  };
  const appendRawBlock = () => {
    while (rawBlock.lines.length > 0 && rawBlock.lines.at(-1).trim() === "") rawBlock.lines.pop();
    const code = rawBlock.lines.join("\n");
    blockTarget(stack).append(<pre>{code}</pre>);
    rawBlock = null;
  };
  const appendHeading = (level, headingText) => {
    const heading = htmlTags.get("h" + level).create();
    blockTarget(stack).append(heading);
    stack.push({ mark: "md-heading", node: heading, block: true });
    appendInline(stack, headingText, singleLineBreaks);
    closeTo(stack, "md-heading");
  };
  const changeQuoteDepth = (depth) => {
    let count = stack.filter(entry => entry.mark === "md-quote").length;
    if (count === depth) return;
    flushParagraph();
    for (; count > depth; count--) closeTo(stack, "md-quote");
    for (; count < depth; count++) {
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
    while (true) {
      const top = stack.at(-1);
      if (top.mark === "md-item" && indent > top.indent) break;
      if (top.mark === "md-list" && top.ordered === marker.ordered && indent >= top.minIndent) break;
      if (top.mark !== "md-item" && top.mark !== "md-list") break;
      stack.pop();
    }
    let list = stack.at(-1);
    if (list.mark !== "md-list") {
      const start = marker.start;
      const element = marker.ordered ? <ol start={start} /> : <ul />;
      const minIndent = list.mark === "md-item" ? list.indent + 1 : 0;
      list.node.append(element);
      list = { mark: "md-list", node: element, block: true, ordered: marker.ordered, minIndent };
      stack.push(list);
    }
    const item = <li />;
    list.node.append(item);
    stack.push({ mark: "md-item", node: item, block: true, paragraphs: true, indent });
  };

  for (const rawLine of text.split("\n")) {
    const line = (rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine).replaceAll("\t", "    ");

    let position = 0;
    let quoteDepth = 0;
    while (true) {
      let next = position;
      while (line[next] === " ") next++;
      if (line[next] !== ">") break;
      quoteDepth++;
      position = line[next + 1] === " " ? next + 2 : next + 1;
    }
    let indent = 0;
    while (line[position + indent] === " ") indent++;
    const content = line.slice(position + indent).trimEnd();

    if (rawBlock?.end === "```") {
      if (content.startsWith("```")) appendRawBlock();
      else rawBlock.lines.push(line.slice(position));
      continue;
    }
    if (rawBlock?.end === "</pre>") {
      const end = line.toLowerCase().indexOf("</pre>");
      rawBlock.lines.push(end === -1 ? line : line.slice(0, end));
      if (end !== -1) appendRawBlock();
      continue;
    }
    if (rawBlock?.end === "indent") {
      if (content === "" || indent >= 4) {
        rawBlock.lines.push(line.slice(position + Math.min(indent, 4)));
        continue;
      }
      appendRawBlock();
    }

    if (content === "") {
      flushParagraph();
      changeQuoteDepth(quoteDepth);
      afterBlankLine = true;
      continue;
    }

    const level = headingLevel(content);
    const isSetext = paragraphLines.length > 0 && stack.at(-1).mark !== "md-item" && quoteDepth === stack.filter(entry => entry.mark === "md-quote").length && isSetextUnderline(content);
    const isRule = !isSetext && isHorizontalRule(content);
    const listMarker = isRule ? null : listMarkerAt(content);
    const preTag = content[0] === "<" ? tagAt(content, 0) : null;
    const isPre = preTag?.name === "pre" && !preTag.closing;
    const isFence = content.startsWith("```");
    const item = stack.findLast(entry => entry.mark === "md-item");
    const continuesItem = item !== undefined && indent > item.indent;

    if (!listMarker && !continuesItem && (afterBlankLine || level > 0 || isRule || isFence || isPre)) {
      flushParagraph();
      closeLists();
    }
    changeQuoteDepth(quoteDepth);
    afterBlankLine = false;

    if (isFence) {
      flushParagraph();
      rawBlock = { end: "```", lines: [] };
    } else if (isPre) {
      flushParagraph();
      const rest = content.slice(preTag.end);
      const end = rest.toLowerCase().indexOf("</pre>");
      rawBlock = { end: "</pre>", lines: rest ? [end === -1 ? rest : rest.slice(0, end)] : [] };
      if (end !== -1) appendRawBlock();
    } else if (indent >= 4 && paragraphLines.length === 0 && !stack.some(entry => entry.mark === "md-item")) {
      rawBlock = { end: "indent", lines: [line.slice(position + 4)] };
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
  const content = createMemo(() => {
    const root = <div data-scope-root class="markdown" />;
    parseMarkdown(root, props.text || "", props.singleLineBreaks ?? true);
    return root;
  });

  return <>{content()}</>;
}

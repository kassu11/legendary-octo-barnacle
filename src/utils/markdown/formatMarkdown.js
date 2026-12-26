import { leaves } from "./strictMarkdown.js";

// In the order that the strict markdown nests them
const markNames = ["spoiler", "strong", "em", "del", "u"];
const markStarts = ["~!", "**", "*", "~~", "<u>"];
const markEnds = ["!~", "**", "*", "~~", "</u>"];

const tokens = new RegExp([
  ...leaves,
  // Links and images without an url yet
  /\[[^[\]\n]*\]\([^()\s]*\)|(?:img\d*%?|webm|youtube)\([^()\s]*\)/,
  /~!(?:\{[^{}<>\n]+\} ?)?\s*|\s*!~(?!~(?!~))|\*\*|\*|~~|<\/?u>|[\uD800-\uDBFF][\uDC00-\uDFFF]|[^]/,
].map(pattern => pattern.source ?? pattern).join("|"), "g");

const isText = line => line.kind === "p" || line.kind === "heading" || line.kind === "li";
const alignTags = { left: "<p align=\"left\">", center: "~~~", right: "<p align=\"right\">", justify: "<p align=\"justify\">" };
const alignName = tag => tag === "~~~" ? "center" : tag.match(/align="(\w+)"/)?.[1];
const alignEnd = tag => tag === "~~~" ? tag : `</${tag.match(/\w+/)[0]}>`;
const isUrl = text => /^https?:\/\/\S+$/.test(text);

// Text is split to units (a character or something that can't be split, like a link) that know their marks, so the order of the marks doesn't matter
function parseUnits({ content, from, to }) {
  const units = [];
  const open = [];
  for (const { 0: text, index } of content.matchAll(tokens)) {
    const unit = { text, index, marks: [], selected: index < to && index + text.length > from };
    const mark = text.trim();
    const end = markEnds.indexOf(mark);
    const start = mark.startsWith("~!") ? 0 : markStarts.indexOf(mark);
    if (open[end] && units.at(-1) !== open[end] && (end === 0 || /\S/.test(content[index - 1]))) {
      const startIndex = units.indexOf(open[end]);
      for (let i = startIndex + 1; i < units.length; i++) units[i].marks[end] = end === 0 ? open[end].text.trim() : open[end].text;
      units.splice(startIndex, 1);
      open[end] = undefined;
      continue;
    }
    if (start !== -1 && !open[start] && (start === 0 || /\S/.test(content[index + text.length] ?? " "))) open[start] = unit;
    units.push(unit);
  }
  return units;
}

// Marks can't start or end with a space
function removeMarksFromEdgeSpaces(units) {
  const isSpace = unit => !unit.text.trim();
  for (let i = 0; i < units.length; i++) {
    if (!isSpace(units[i])) continue;
    const left = units[i - 1]?.marks ?? [];
    let next = i;
    while (next < units.length && isSpace(units[next])) next++;
    const right = units[next]?.marks ?? [];
    for (; i < next; i++) {
      const { marks } = units[i];
      const different = markNames.findIndex((_, mark) => left[mark] !== right[mark] || left[mark] !== marks[mark]);
      if (different !== -1) marks.length = Math.min(marks.length, different);
    }
  }
}

function writeUnits(line, units) {
  let content = "";
  let marks = [];
  let from, to;
  const changeMarks = next => {
    let same = 0;
    while (same < markNames.length && marks[same] === next[same]) same++;
    for (let i = markNames.length - 1; i >= same; i--) {
      if (marks[i]) content += (i === 0 && content.endsWith("~~") ? " " : "") + markEnds[i];
    }
    for (let i = same; i < markNames.length; i++) {
      if (next[i]) content += next[i] + (next[i].endsWith("}") ? " " : "");
    }
    marks = next;
  };

  removeMarksFromEdgeSpaces(units);
  for (const unit of units) {
    changeMarks(unit.marks);
    if (unit.selected || unit.index >= line.from) from ??= content.length + (unit.selection?.[0] ?? 0);
    content += unit.text;
    if (unit.selected) to = unit.selection ? content.length - unit.text.length + unit.selection[1] : content.length;
  }
  changeMarks([]);
  line.content = content;
  line.from = from ?? content.length;
  line.to = Math.max(to ?? 0, line.from);
}

// Marks of the block can be in any order at the start of the line
function parseLine(raw) {
  const line = { raw, kind: "p", quote: 0, level: 0, alignTag: "", content: raw };
  for (let match; (match = line.content.match(/^(?:>(?: |$)|(#{1,5}) +(?=\S)|((?: {2})*)(?:-|(\d+)\.) +(?=\S)|~~~ ?(?=\S)|<(?:p(?= )|div)(?: align="(?:left|center|right|justify)")?>)/)); line.content = line.content.slice(match[0].length)) {
    const [mark, heading, indent, number] = match;
    if (mark[0] === ">") line.quote++;
    else if (/^[~<]/.test(mark)) {
      if (line.alignTag) break;
      line.alignTag = mark.trim();
    } else if (line.kind !== "p") break;
    else if (heading) Object.assign(line, { kind: "heading", level: heading.length });
    else Object.assign(line, { kind: "li", level: indent.length / 2, type: number ? "ol" : "ul", number });
  }
  line.contentStart = raw.length - line.content.length;
  const kinds = { "": "blank", "---": "hr", "```": "fence", "!~": "spoilerEnd" };
  if (line.kind === "p" && !line.alignTag) line.kind = kinds[line.content.trim()] ?? (/^~!(?:\{[^{}<>]+\})?$/.test(line.content) ? "spoilerStart" : "p");
  return line;
}

function parseLines(text) {
  const lines = text.split("\n").map(parseLine);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.kind === "fence") {
      const end = lines.findIndex((other, index) => index > i && other.kind === "fence" && other.quote === line.quote);
      if (end === -1) line.kind = "p";
      for (let j = i; j <= end; j++) {
        const content = lines[j].raw.replace(new RegExp(`^(?:> ?){0,${line.quote}}`), "");
        Object.assign(lines[j], { kind: j === i || j === end ? "fence" : "code", block: line, quote: line.quote, alignTag: "", content, contentStart: lines[j].raw.length - content.length });
      }
      i = Math.max(i, end);
    } else if (line.kind === "spoilerStart") {
      const end = lines.findIndex((other, index) => index > i && (other.kind === "spoilerEnd" || other.kind === "spoilerStart"));
      if (lines[end]?.kind !== "spoilerEnd") line.kind = "p";
      else for (let j = i; j <= end; j++) lines[j].spoiler = line;
    } else if (line.kind === "spoilerEnd" && !line.spoiler) {
      line.kind = "p";
    } else if (line.alignTag) {
      const { alignTag } = line;
      const endTag = alignEnd(alignTag);
      const continues = next => next && !next.alignTag && next.quote === line.quote && (next.kind === "p" || (next.kind === "blank" && alignTag !== "~~~"));
      let end = i;
      while (!lines[end].content.endsWith(endTag) && line.kind === "p" && continues(lines[end + 1])) end++;
      if (lines[end].content.endsWith(endTag)) {
        lines[end].content = lines[end].content.slice(0, -endTag.length).trimEnd();
        for (let j = i; j <= end; j++) lines[j].alignTag = alignTag;
      } else {
        line.alignTag = "";
        line.content = alignTag + line.content;
        line.contentStart -= alignTag.length;
      }
      i = end;
    }
  }
  return lines;
}

function needsEmptyLine(line, next) {
  if (line.kind === "blank" || next.kind === "blank" || line.kind === "spoilerStart" || next.kind === "spoilerEnd") return false;
  if (line.block && line.block === next.block) return false;
  if (line.quote !== next.quote || line.kind !== next.kind || line.alignTag !== next.alignTag && line.kind === "p") return true;
  return line.kind === "li" ? next.level === 0 && next.list !== line.list : line.kind !== "p";
}

// Items of the list are numbered from one without gaps, and lists of the same type can't be after each other
function fixLists(lines) {
  let levels = [];
  let previous;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.kind === "blank") continue;
    if (line.kind === "li" && previous?.kind === "li" && previous.quote === line.quote) {
      const continues = line.level > 0 || levels[0].type === line.type;
      const blanks = i - lines.indexOf(previous) - 1;
      if (blanks && continues && (previous.touched || line.touched)) {
        lines.splice(i - blanks, blanks);
        i -= blanks;
        previous.touched = line.touched = true;
      } else if (blanks || !continues) levels = [];
      else if (previous.touched) line.touched = true;
    } else levels = [];
    previous = line;
    if (line.kind !== "li") continue;
    const level = Math.min(line.level, levels.length);
    levels.length = Math.min(levels.length, level + 1);
    levels[level] ??= { type: line.type, count: 0 };
    levels[level].count++;
    line.list = levels[0];
    if (line.touched) Object.assign(line, { level, type: levels[level].type, number: levels[level].count });
  }
}

// Empty lines are aligned only when they are inside of the same aligned text
function fixBlankLines(lines) {
  lines.forEach((line, i) => {
    if (line.kind !== "blank" || !line.touched) return;
    const previous = lines.findLast((other, index) => index < i && other.kind !== "blank");
    const next = lines.find((other, index) => index > i && other.kind !== "blank");
    line.quote = Math.min(line.quote, previous?.quote ?? line.quote, next?.quote ?? line.quote);
    if ([previous, next].some(other => other?.kind !== "p" || other.alignTag !== line.alignTag || other.quote !== line.quote)) line.alignTag = "";
  });
}

function writeLines(lines) {
  fixLists(lines);
  fixBlankLines(lines);
  let text = "";
  let start, end;
  lines.forEach((line, i) => {
    const previous = lines[i - 1];
    const next = lines[i + 1];
    const separate = other => other && (line.touched || other.touched) && (other === next ? needsEmptyLine(line, next) : needsEmptyLine(previous, line));
    if (previous) text += "\n";
    if (separate(previous)) text += "> ".repeat(Math.min(previous.quote, line.quote)).trimEnd() + "\n";
    if (!line.touched) {
      text += line.raw;
      return;
    }

    const isParagraph = other => other?.kind === "p" || other?.kind === "blank";
    const joins = other => isParagraph(other) && isParagraph(line) && other.alignTag === line.alignTag && !separate(other);
    let prefix = "> ".repeat(line.quote);
    if (line.kind === "blank" || (line.kind === "code" && !line.content)) prefix = prefix.trimEnd();
    if (line.kind === "heading") prefix += "#".repeat(line.level) + " ";
    if (line.kind === "li") prefix += "  ".repeat(line.level) + (line.type === "ol" ? line.number + ". " : "- ");
    if (line.alignTag && !joins(previous)) prefix += line.alignTag + (line.alignTag === "~~~" && /^~~(?!~)/.test(line.content) ? " " : "");
    text += prefix;
    if (line.selected) {
      start ??= text.length + line.from;
      end = text.length + line.to;
    }
    text += line.content;
    if (line.alignTag && !joins(next)) text += (line.alignTag === "~~~" && /~~$|:\/\/[^\s()*~!<]*$/.test(line.content) ? " " : "") + alignEnd(line.alignTag);
  });
  return { text, start: start ?? text.length, end: end ?? text.length };
}

function selectLines(lines, start, end) {
  let position = 0;
  for (const line of lines) {
    const lineEnd = position + line.raw.length;
    // Line isn't selected when the selection ends right before its first character
    line.selected = lineEnd >= start && (position < end || (position === end && start === end) || position === start);
    const toContent = offset => Math.min(Math.max(offset - position - line.contentStart, 0), line.content.length);
    line.from = toContent(start);
    line.to = toContent(end);
    position = lineEnd + 1;
  }
  const first = lines.findIndex(line => line.selected && line.kind !== "blank");
  const last = lines.findLastIndex(line => line.selected && line.kind !== "blank");
  if (first !== -1) lines.forEach((line, i) => line.selected &&= i >= first && i <= last);
}

function touchLines(lines) {
  const touchFrom = (i, step) => {
    for (; lines[i] && !lines[i].touched; i += step) {
      lines[i].touched = true;
      if (lines[i].kind === "blank" && !lines[i].alignTag) return;
    }
  };
  lines.forEach((line, i) => {
    if (!line.selected) return;
    line.touched = true;
    touchFrom(i - 1, -1);
    touchFrom(i + 1, 1);
  });
}

function insertText(line, text) {
  line.content = line.content.slice(0, line.to) + text + line.content.slice(line.to);
  line.from = line.to;
  line.to += text.length;
  if (line.kind === "blank") line.kind = "p";
}

// Without a selection the word at the cursor is selected, or a new one is added
function selectWord(line) {
  if (line.from !== line.to) return;
  line.from -= line.content.slice(0, line.from).match(/[\p{L}\p{N}_]*$/u)[0].length;
  line.to += line.content.slice(line.to).match(/^[\p{L}\p{N}_]*/u)[0].length;
  if (line.from === line.to) insertText(line, "text");
}

function toggleMark(lines, mark) {
  const selected = lines.map(line => parseUnits(line));
  const units = selected.flat().filter(unit => unit.selected);
  const remove = units.every(unit => unit.marks[mark] || !unit.text.trim());
  for (const unit of units) unit.marks[mark] = remove ? undefined : unit.marks[mark] || markStarts[mark];
  lines.forEach((line, i) => writeUnits(line, selected[i]));
}

// Replaces the selected text with a unit that can't have marks inside of it
function replaceSelection(line, replace) {
  const { content, from, to } = line;
  line.from += content.slice(from, to).search(/\S|$/);
  line.to -= content.slice(line.from, to).match(/\s*$/)[0].length;
  const units = parseUnits(line);
  const first = units.findIndex(unit => unit.selected);
  if (first === -1) return;
  const selected = units.filter(unit => unit.selected);
  const { text, selection } = replace(selected.map(unit => unit.text).join(""), selected.length === 1);
  units.splice(first, selected.length, { ...selected[0], text, selection });
  writeUnits(line, units);
}

const select = (text, part) => ({ text, selection: [text.lastIndexOf(part), text.lastIndexOf(part) + part.length] });

function createLink(text, isUnit) {
  const link = isUnit && text.match(/^\[ ?(.*?) ?\]\(.*\)$/);
  if (link) return { text: link[1] };
  if (isUrl(text)) return { text: `[text](${text})`, selection: [1, 5] };
  const image = isUnit && /^img\S*\(/.test(text);
  return select(image ? `[ ${text} ](https://)` : `[${text.replace(/\[([^[\]]*)\]\([^()\s]*\)/g, "$1").replace(/[[\]`]/g, "")}](https://)`, "https://");
}

function createCode(text, isUnit) {
  const code = isUnit && text.match(/^`(.*)`$/);
  return code ? { text: code[1] } : { text: "`" + text.replaceAll("`", "") + "`" };
}

const embeds = {
  image: url => `img(${url})`,
  video: url => `webm(${url})`,
  youtube: url => `youtube(${url.replace(/^https:\/\/\S*(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11}).*$/, "https://www.youtube.com/watch?v=$1")})`,
};

function insertEmbed(line, embed) {
  if (!isUrl(line.content.slice(line.from, line.to).trim())) {
    insertText(line, "https://");
    if (/[A-Za-z\d]/.test(line.content[line.from - 1])) {
      line.content = line.content.slice(0, line.from) + " " + line.content.slice(line.from);
      line.from++;
      line.to++;
    }
  }
  replaceSelection(line, url => {
    const secureUrl = url.replace(/^http:/, "https:");
    const text = embed(secureUrl);
    return url === "https://" ? select(text, url) : { text };
  });
}

const selectBlocks = (lines, blockName, isPartial) => {
  const blocks = new Set(lines.filter(line => line.selected && line[blockName] && isPartial(line)).map(line => line[blockName]));
  for (const line of lines) {
    if (line.selected || !blocks.has(line[blockName])) continue;
    Object.assign(line, { selected: true, touched: true, from: 0, to: line.content.length });
  }
};

function toggleQuote(lines) {
  selectBlocks(lines, "block", () => true);
  selectBlocks(lines, "spoiler", line => line.spoiler.quote > 0 || line === line.spoiler || line.kind === "spoilerEnd");
  const selected = lines.filter(line => line.selected);
  const remove = selected.every(line => line.quote > 0 || line.kind === "blank");
  for (const line of selected) {
    if (remove) line.quote = Math.max(line.quote - 1, 0);
    else line.quote ||= 1;
  }
}

// Lists have their own levels, and everything else is indented with quotes
function indentLines(lines, step) {
  selectBlocks(lines, "block", () => true);
  selectBlocks(lines, "spoiler", line => line.spoiler.quote > 0 || line === line.spoiler || line.kind === "spoilerEnd");
  let parentLevel = Infinity;
  for (const line of lines) {
    const isNested = line.kind === "li" && line.level > parentLevel;
    if (!line.selected && !isNested) {
      parentLevel = Infinity;
      continue;
    }
    if (line.kind !== "li") {
      line.quote = Math.min(Math.max(line.quote + step, 0), 5);
      continue;
    }
    if (!isNested) parentLevel = line.level;
    line.level = Math.min(Math.max(line.level + step, 0), 5);
  }
}

function toggleHeading(lines) {
  const first = lines[0];
  const level = first.kind === "heading" ? (first.level + 1) % 4 : 1;
  for (const line of lines) Object.assign(line, { kind: level && level <= 3 ? "heading" : "p", level });
}

function toggleList(lines, selected, type) {
  if (selected.every(line => line.kind === "li" && line.type === type)) {
    for (const line of selected) Object.assign(line, { kind: "p", level: 0 });
    return;
  }
  for (const line of selected) {
    // Other items of the same list have to change with it
    for (const step of line.kind === "li" ? [-1, 1] : []) {
      for (let i = lines.indexOf(line) + step; lines[i]?.kind === "li" && lines[i].level >= line.level; i += step) {
        if (lines[i].level === line.level) lines[i].type = type;
      }
    }
    Object.assign(line, { level: line.kind === "li" ? line.level : 0, kind: "li", type });
  }
}

function wrapSelectedLines(lines, start, end) {
  const quote = Math.min(...lines.filter(line => line.selected && line.kind !== "blank").map(line => line.quote));
  for (const line of lines) if (line.selected) line.quote = Math.max(line.quote, quote);
  const edge = { quote, touched: true, alignTag: "" };
  lines.splice(lines.findIndex(line => line.selected), 0, { ...edge, ...start });
  lines.splice(lines.findLastIndex(line => line.selected) + 1, 0, { ...edge, ...end });
  return quote;
}

function removeLines(lines, isRemoved) {
  for (let i = lines.length - 1; i >= 0; i--) if (isRemoved(lines[i])) lines.splice(i, 1);
}

function toggleSpoilerBlock(lines) {
  selectBlocks(lines, "block", () => true);
  selectBlocks(lines, "spoiler", () => true);
  const remove = lines.every(line => !line.selected || line.spoiler || line.kind === "blank");
  removeLines(lines, line => line.selected && (line.kind === "spoilerStart" || line.kind === "spoilerEnd"));
  if (remove) return;
  for (const line of lines) {
    if (!line.selected || !isText(line)) continue;
    const units = parseUnits(line);
    for (const unit of units) unit.marks[0] = undefined;
    writeUnits(line, units);
  }
  wrapSelectedLines(lines, { kind: "spoilerStart", content: "~!" }, { kind: "spoilerEnd", content: "!~" });
}

function toggleCodeBlock(lines) {
  selectBlocks(lines, "block", () => true);
  if (lines.some(line => line.selected && line.kind === "fence")) {
    removeLines(lines, line => line.selected && line.kind === "fence");
    for (const line of lines) if (line.selected && line.kind === "code") Object.assign(line, { kind: line.content.trim() ? "p" : "blank", block: undefined });
    return;
  }
  selectBlocks(lines, "spoiler", line => line === line.spoiler || line.kind === "spoilerEnd");
  const block = {};
  const quote = wrapSelectedLines(lines, { kind: "fence", content: "```", block }, { kind: "fence", content: "```", block });
  for (const line of lines) {
    if (!line.selected) continue;
    const content = line.raw.replace(new RegExp(`^(?:> ?){0,${quote}}`), "") || line.content;
    Object.assign(line, { kind: "code", content, quote, block, alignTag: "", from: 0, to: content.length });
  }
}

/**
 * Formats the selected text like the buttons of a text editor. The marks are always written in the order and form that the strict markdown expects.
 *
 * @param {string} text
 * @param {number} start Start of the selection
 * @param {number} end End of the selection
 * @param {"strong" | "em" | "del" | "u" | "spoiler" | "code" | "link" | "image" | "video" | "youtube" | "heading" | "quote" | "ul" | "ol" | "indent" | "outdent" | "left" | "center" | "right" | "justify"} format
 * @returns {{ text: string, start: number, end: number }} The new text and selection
 */
export function formatMarkdown(text, start, end, format) {
  const lines = parseLines(text);
  selectLines(lines, start, end);
  const selected = lines.filter(line => line.selected);
  const first = selected[0];
  if (first.kind === "blank" && !embeds[format]) insertText(first, "text");
  touchLines(lines);

  const textLines = selected.filter(isText);
  const isBlock = selected.length > 1 || first.block || first.spoiler;
  for (const line of textLines) writeUnits(line, parseUnits(line));

  if (format === "quote") toggleQuote(lines);
  else if (format === "indent" || format === "outdent") indentLines(lines, format === "indent" ? 1 : -1);
  else if (format === "spoiler" && isBlock) toggleSpoilerBlock(lines);
  else if (format === "code" && (selected.length > 1 || first.block)) toggleCodeBlock(lines);
  else if (embeds[format]) {
    const line = selected.at(-1);
    if (isText(line) || line.kind === "blank") insertEmbed(line, embeds[format]);
  } else if (textLines.length) {
    if (format === "heading") toggleHeading(textLines);
    else if (format === "ul" || format === "ol") toggleList(lines, textLines, format);
    else if (alignTags[format]) {
      const alignTag = textLines.every(line => line.alignTag && alignName(line.alignTag) === format) ? "" : alignTags[format];
      for (const line of textLines) line.alignTag = alignTag;
    } else {
      if (textLines.length === 1) selectWord(textLines[0]);
      if (format === "link") replaceSelection(textLines[0], createLink);
      else if (format === "code") replaceSelection(textLines[0], createCode);
      else toggleMark(textLines, markNames.indexOf(format));
    }
  }
  return writeLines(lines);
}

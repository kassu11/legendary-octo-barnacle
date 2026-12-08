import { createMemo } from "solid-js";
import "./Markdown.scoped.css";

const headings = [() => <h1 />, () => <h2 />, () => <h3 />, () => <h4 />, () => <h5 />];

const emphasisMarks = [
  ["**", () => <strong />],
  ["__", () => <strong />],
  ["~~", () => <del />],
  ["*", () => <em />],
  ["_", () => <em />],
];

function isWhitespace(char) {
  return char === undefined || char === " " || char === "\t" || char === "\n";
}

function isWordCharacter(char) {
  return char !== undefined && (char.toLowerCase() !== char.toUpperCase() || (char >= "0" && char <= "9"));
}

function isSafeUrl(url) {
  return url.startsWith("https://") || url.startsWith("http://");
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
  const url = text.slice(textEnd + 2, urlEnd).trim();
  return isSafeUrl(url) ? { textEnd, urlEnd, url } : null;
}

function appendInline(parent, text) {
  const stack = [{ mark: null, node: parent }];
  let plainText = "";
  let i = 0;

  const flush = () => {
    if (plainText) stack.at(-1).node.append(plainText);
    plainText = "";
  };
  const open = (mark, element, entry = {}) => {
    flush();
    stack.at(-1).node.append(element);
    stack.push({ mark, node: element, ...entry });
  };
  const close = (mark) => {
    flush();
    while (stack.length > 1 && stack.pop().mark !== mark);
  };
  const isOpen = (mark) => stack.some(entry => entry.mark === mark);

  main: while (i < text.length) {
    const char = text[i];
    const top = stack.at(-1);
    const image = text.startsWith("![", i) ? linkAt(text, i + 1) : null;
    const link = char === "[" ? linkAt(text, i) : null;
    const closingLink = stack.find(entry => entry.closeAt === i);

    if (char === "\\" && i + 1 < text.length && text[i + 1] !== "\n") {
      plainText += text[i + 1];
      i += 2;
    } else if (char === "\n") {
      flush();
      top.node.append(<br />);
      i++;
    } else if (closingLink) {
      close(closingLink.mark);
      i = closingLink.resumeAt;
    } else if (top.emphasis && text.startsWith(top.mark, i) && !isWhitespace(text[i - 1]) && !(top.mark[0] === "_" && isWordCharacter(text[i + top.mark.length]))) {
      close(top.mark);
      i += top.mark.length;
    } else if (char === "`" && text.indexOf("`", i + 1) !== -1) {
      const end = text.indexOf("`", i + 1);
      open("`", <code />);
      plainText = text.slice(i + 1, end);
      close("`");
      i = end + 1;
    } else if (text.startsWith("~!", i) && !isOpen("~!") && text.indexOf("!~", i + 2) !== -1) {
      const content = <span class="text" />;
      flush();
      top.node.append(<details class="spoiler"><summary>{content}</summary></details>);
      stack.push({ mark: "~!", node: content });
      i += 2;
    } else if (text.startsWith("!~", i) && isOpen("~!")) {
      close("~!");
      i += 2;
    } else if (image) {
      const alt = text.slice(i + 2, image.textEnd);
      flush();
      top.node.append(<img src={image.url} alt={alt} />);
      i = image.urlEnd + 1;
    } else if (link) {
      open("[", <a href={link.url} target="_blank" rel="noopener noreferrer" />, { closeAt: link.textEnd, resumeAt: link.urlEnd + 1 });
      i++;
    } else {
      for (const [mark, createElement] of emphasisMarks) {
        if (!text.startsWith(mark, i)) continue;
        const canOpen = !isWhitespace(text[i + mark.length]) && !(mark[0] === "_" && isWordCharacter(text[i - 1]));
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

function headingLevel(line) {
  let level = 0;
  while (line[level] === "#") level++;
  return level <= 5 && (line[level] === " " || line.length === level) ? level : 0;
}

function isHorizontalRule(line) {
  let count = 0;
  for (const char of line) {
    if (char === line[0]) count++;
    else if (char !== " ") return false;
  }
  return count >= 3 && (line[0] === "-" || line[0] === "*" || line[0] === "_");
}

function listItemTextStart(line) {
  if ((line[0] === "-" || line[0] === "*" || line[0] === "+") && line[1] === " ") return 2;
  let digits = 0;
  while (line[digits] >= "0" && line[digits] <= "9") digits++;
  if (digits > 0 && (line[digits] === "." || line[digits] === ")") && line[digits + 1] === " ") return digits + 2;
  return 0;
}

function parseMarkdown(root, text) {
  const quotes = [root];
  let paragraphLines = [];
  let list = null;
  let codeLines = null;

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const paragraph = <p />;
    quotes.at(-1).append(paragraph);
    appendInline(paragraph, paragraphLines.join("\n"));
    paragraphLines = [];
  };
  const closeBlocks = () => {
    flushParagraph();
    list = null;
  };
  const appendCodeBlock = () => {
    const code = codeLines.join("\n");
    quotes.at(-1).append(<pre><code>{code}</code></pre>);
    codeLines = null;
  };

  for (const rawLine of text.split("\n")) {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;

    if (codeLines) {
      if (line.trim().startsWith("```")) appendCodeBlock();
      else codeLines.push(line);
      continue;
    }

    let content = line.trimStart();
    let quoteDepth = 0;
    while (content[0] === ">") {
      quoteDepth++;
      content = content.slice(1).trimStart();
    }
    if (quoteDepth !== quotes.length - 1) closeBlocks();
    while (quotes.length - 1 > quoteDepth) quotes.pop();
    while (quotes.length - 1 < quoteDepth) {
      const quote = <blockquote />;
      quotes.at(-1).append(quote);
      quotes.push(quote);
    }

    const level = headingLevel(content);
    const listTextStart = listItemTextStart(content);

    if (content.trim() === "") {
      closeBlocks();
    } else if (content.startsWith("```")) {
      closeBlocks();
      codeLines = [];
    } else if (level > 0) {
      closeBlocks();
      const heading = headings[level - 1]();
      quotes.at(-1).append(heading);
      appendInline(heading, content.slice(level).trim());
    } else if (isHorizontalRule(content)) {
      closeBlocks();
      quotes.at(-1).append(<hr />);
    } else if (listTextStart > 0) {
      flushParagraph();
      const ordered = content[0] >= "0" && content[0] <= "9";
      if (!list || list.ordered !== ordered) {
        const start = Number.parseInt(content, 10);
        list = { ordered, element: ordered ? <ol start={start} /> : <ul /> };
        quotes.at(-1).append(list.element);
      }
      const item = <li />;
      list.element.append(item);
      appendInline(item, content.slice(listTextStart));
    } else {
      list = null;
      paragraphLines.push(content);
    }
  }

  if (codeLines) appendCodeBlock();
  flushParagraph();
}

export function Markdown(props) {
  const content = createMemo(() => {
    const root = <div data-scope-root class="markdown" />;
    parseMarkdown(root, props.text || "");
    return root;
  });

  return <>{content()}</>;
}

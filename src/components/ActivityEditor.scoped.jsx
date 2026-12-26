import { createEffect, createSignal, For, Show } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import { ActivityCard } from "@/components/Activity.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { AlignCenterIcon, BoldIcon, CodeIcon, EyeOffIcon, HeadingIcon, ImageIcon, ItalicIcon, LinkOutlineIcon, ListIcon, OrderedListIcon, QuoteIcon, StrikethroughIcon, UnderlineIcon, VideoIcon, YoutubeIcon } from "@/assets/icons.jsx";
import { authUserData, fetchActivityLinkedMedia } from "@/state/globalState.js";
import { formatMarkdown } from "@/utils/markdown/formatMarkdown.js";
import "./ActivityEditor.scoped.css";

const inlineFormats = [
  { format: "strong", label: "Bold", icon: BoldIcon, key: "b" },
  { format: "em", label: "Italic", icon: ItalicIcon, key: "i" },
  { format: "del", label: "Strikethrough", icon: StrikethroughIcon },
  { format: "u", label: "Underline", icon: UnderlineIcon, key: "u" },
  { format: "spoiler", label: "Spoiler", icon: EyeOffIcon },
  { format: "code", label: "Code", icon: CodeIcon },
  { format: "link", label: "Link", icon: LinkOutlineIcon, key: "k" },
];
const blockFormats = [
  { format: "heading", label: "Heading", icon: HeadingIcon },
  { format: "quote", label: "Quote", icon: QuoteIcon },
  { format: "ul", label: "Bullet list", icon: ListIcon },
  { format: "ol", label: "Numbered list", icon: OrderedListIcon },
  { format: "center", label: "Center", icon: AlignCenterIcon },
];
const embedFormats = [
  { format: "image", label: "Image", icon: ImageIcon },
  { format: "video", label: "WebM video", icon: VideoIcon },
  { format: "youtube", label: "YouTube video", icon: YoutubeIcon },
];
const toolbar = [inlineFormats, blockFormats, embedFormats];
const isMac = navigator.platform.startsWith("Mac");
const shortcutModifier = isMac ? "⌘" : "Ctrl+";

// Inserts only the changed part like the user would have typed it, so the browser's own undo also works for the formatting
function replaceText(textarea, { text, start, end }) {
  const { value } = textarea;
  const shorter = Math.min(value.length, text.length);
  let prefix = 0;
  while (prefix < shorter && value[prefix] === text[prefix]) prefix++;
  let suffix = 0;
  while (suffix < shorter - prefix && value.at(-1 - suffix) === text.at(-1 - suffix)) suffix++;

  textarea.focus();
  if (value !== text) {
    const inserted = text.slice(prefix, text.length - suffix);
    textarea.setSelectionRange(prefix, value.length - suffix);
    document.execCommand(inserted ? "insertText" : "delete", false, inserted);
  }
  textarea.setSelectionRange(start, end);
}

function FormatButtons(props) {
  return (
    <For each={props.formats}>{({ format, label, icon: Icon, key }) => (
      <button type="button" class="format-button" aria-label={label} onMouseDown={e => e.preventDefault()} onClick={() => props.onFormat(format)}>
        <Icon scoped class="icon" />
        <Tooltip placements={["top", "bottom"]}>{label}{key && ` (${shortcutModifier}${key.toUpperCase()})`}</Tooltip>
      </button>
    )}</For>
  );
}

/**
 * Text field for writing activities and replies with a preview of how AniList would show the text
 *
 * @param {Object} props
 * @param {string} props.label Shown when the field is empty
 */
export function ActivityEditor(props) {
  const [text, setText] = createSignal("");
  const [selectionMenu, setSelectionMenu] = createSignal();
  let textarea;

  const previewActivity = {
    type: "TEXT",
    get user() { return authUserData().data; },
    get text() { return text(); },
  };

  const fetchLinkedMedia = debounce(value => fetchActivityLinkedMedia([{ text: value }]), 700);
  createEffect(() => fetchLinkedMedia(text()));

  const format = name => {
    replaceText(textarea, formatMarkdown(textarea.value, textarea.selectionStart, textarea.selectionEnd, name));
    if (textarea.selectionStart === textarea.selectionEnd) setSelectionMenu();
  };

  const formatWithShortcut = e => {
    setSelectionMenu();
    if (!(isMac ? e.metaKey : e.ctrlKey) || e.shiftKey || e.altKey) return;
    const shortcut = inlineFormats.find(({ key }) => key === e.key.toLowerCase());
    if (!shortcut) return;
    e.preventDefault();
    format(shortcut.format);
  };

  // Touch devices show their own menu for the selected text
  const openMenuAfterSelecting = e => {
    setSelectionMenu();
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    document.addEventListener("pointerup", ({ clientX, clientY }) => {
      // Clicking a selected text removes the selection only after this event
      setTimeout(() => {
        if (document.activeElement !== textarea || textarea.selectionStart === textarea.selectionEnd) return;
        const { left, top, height } = textarea.getBoundingClientRect();
        setSelectionMenu({ x: clientX - left, y: Math.min(Math.max(clientY - top, 0), height) });
      });
    }, { once: true });
  };

  return (
    <div data-scope-root class="activity-editor">
      <div class="editor">
        <div class="toolbar" role="group" aria-label="Formatting">
          <For each={toolbar}>{formats => (
            <div class="formats"><FormatButtons formats={formats} onFormat={format} /></div>
          )}</For>
        </div>
        <div class="field">
          <textarea ref={elem => textarea = elem} aria-label={props.label} placeholder={props.label} onInput={e => setText(e.currentTarget.value)} onKeyDown={formatWithShortcut} onPointerDown={openMenuAfterSelecting} onBlur={() => setSelectionMenu()} onScroll={() => setSelectionMenu()} />
          <Show when={selectionMenu()}>
            <div class="selection-menu" role="group" aria-label="Format the selected text" style={{ "--scoped-x": selectionMenu().x + "px", "--scoped-y": selectionMenu().y + "px" }}>
              <FormatButtons formats={inlineFormats} onFormat={format} />
            </div>
          </Show>
        </div>
      </div>
      <Show when={text().trim() && authUserData()}>
        <section class="preview" aria-label="Preview">
          <ActivityCard preview activity={previewActivity} />
        </section>
      </Show>
    </div>
  );
}

import { createSignal, splitProps } from "solid-js";
import { Portal } from "solid-js/web";
import { CommentIcon } from "@/assets/icons.jsx";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { Drawer } from "@/components/ui/Drawer.scoped.jsx";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import "./EntryNotesButton.scoped.css";

/**
 * Comment icon button for the notes of a media list entry.
 * Hover shows the start of the notes, click opens all of the notes as markdown: a drawer on narrow screens, a modal on wide screens.
 *
 * @param {Object} props
 * @param {string} props.notes
 * @param {string} [props.title] Heading of the drawer, defaults to "Notes"
 */
export function EntryNotesButton(props) {
  const [local, scoping] = splitProps(props, ["notes", "title", "class"]);
  const [open, setOpen] = createSignal(false);
  const isNarrow = useMediaQuery("(width < 40em)");
  const title = () => local.title || "Notes";

  const openNotes = e => {
    if (!e.currentTarget.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };

  return (
    <button {...scoping} data-scope-root type="button" classList={{ "entry-notes-button": !local.class, [local.class]: !!local.class }} aria-label={"Open " + title().toLowerCase()} onClick={openNotes}>
      <CommentIcon scoped />
      <Tooltip placements={["top", "bottom"]}>
        <span class="notes-preview">{local.notes}</span>
        <span class="read-more">Click to read more</span>
      </Tooltip>
      <Portal>
        <div class="notes-dialog" onClick={e => e.stopPropagation()}>
          <Drawer open={open()} onClose={() => setOpen(false)} label={title()} title={title()} closeButton centered={!isNarrow()}>
            <div class="notes-content">
              <Markdown text={local.notes} />
            </div>
          </Drawer>
        </div>
      </Portal>
    </button>
  );
}

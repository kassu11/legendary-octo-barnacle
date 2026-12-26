import { createUniqueId, For, Show } from "solid-js";
import { InfoOutlineIcon } from "@/assets/icons.jsx";
import { CreatedAt } from "@/components/CreatedAt.jsx";
import { createHover, HoverPortal } from "@/hooks/createHover.jsx";
import "./PreviousNames.scoped.css";

export function PreviousNames(props) {
  const hover = createHover({ placements: ["bottom", "top"], offset: 8, keepOpenOnClick: true, openOnTap: true });
  const panelId = createUniqueId();

  return (
    <>
      <button
        type="button"
        class="previous-names-button"
        aria-label="Previous names"
        aria-describedby={hover.isOpen() ? panelId : undefined}
        ref={hover.triggerRef}
      >
        <InfoOutlineIcon scoped class="icon" />
      </button>
      <Show when={hover.isOpen()}>
        <HoverPortal>
          <div id={panelId} role="tooltip" class="previous-names" ref={hover.floatingRef}>
            <p>Previously known as</p>
            <ul>
              <For each={props.names.toSorted((a, b) => b.updatedAt - a.updatedAt)}>{previous => (
                <li>
                  <span class="name">{previous.name}</span>
                  <CreatedAt scoped class="time" createdAt={previous.updatedAt} />
                </li>
              )}</For>
            </ul>
          </div>
        </HoverPortal>
      </Show>
    </>
  );
}

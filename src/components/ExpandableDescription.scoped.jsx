import { createRenderEffect, createSignal, createUniqueId, Match, on, onCleanup, onMount, Show, Switch } from "solid-js";
import "./ExpandableDescription.scoped.css";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { ChevronDownIcon } from "@/assets/icons.jsx";

export function ExpandableDescription(props) {
  const [expanded, setExpanded] = createSignal(false);
  const [overflowing, setOverflowing] = createSignal(false);
  const textId = createUniqueId();
  let box;
  let content;

  createRenderEffect(on(() => props.text, () => setExpanded(false)));

  onMount(() => {
    const observer = new ResizeObserver(() => {
      if (!expanded()) setOverflowing(content.offsetHeight > box.clientHeight + 1);
    });
    observer.observe(content);
    observer.observe(box);
    onCleanup(() => observer.disconnect());
  });

  return (
    <section data-scope-root class="expandable-description" classList={{ expanded: expanded(), overflowing: overflowing() }}>
      <h2 class="visually-hidden">Description</h2>
      <div class="text" ref={elem => box = elem} id={textId}>
        <div ref={elem => content = elem}>
          <Switch>
            <Match when={props.text}>
              <Markdown text={props.text} singleLineBreaks={false} />
            </Match>
            <Match when={props.loading}>
              <p class="placeholder">Loading description</p>
            </Match>
            <Match when={!props.loading}>
              <p class="placeholder">No description.</p>
            </Match>
          </Switch>
        </div>
      </div>
      <Show when={overflowing()}>
        <button class="toggle" aria-expanded={expanded()} aria-controls={textId} onClick={() => setExpanded(state => !state)}>
          <span class="visually-hidden">
            <Show when={expanded()} fallback="Read more">Show less</Show>
          </span>
          <ChevronDownIcon scoped class="icon" />
        </button>
      </Show>
    </section>
  );
}

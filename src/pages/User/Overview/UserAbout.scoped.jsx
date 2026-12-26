import { createRenderEffect, createSignal, on, onCleanup, onMount, Show } from "solid-js";
import { ChevronDownIcon } from "@/assets/icons.jsx";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { fetchLinkedEntries } from "@/state/globalState.js";
import "./UserAbout.scoped.css";

export function UserAbout(props) {
  const [expanded, setExpanded] = createSignal(false);
  const [overflowing, setOverflowing] = createSignal(false);
  let section;
  let box;
  let content;

  const toggle = () => {
    const collapsing = expanded();
    setExpanded(!collapsing);
    if (collapsing && section.getBoundingClientRect().top < 0) section.scrollIntoView({ block: "start" });
  };

  createRenderEffect(on(() => props.text, text => {
    setExpanded(false);
    fetchLinkedEntries([text]);
  }));

  onMount(() => {
    const observer = new ResizeObserver(() => {
      if (!expanded()) setOverflowing(content.offsetHeight > box.clientHeight + 1);
    });
    observer.observe(content);
    observer.observe(box);
    onCleanup(() => observer.disconnect());
  });

  return (
    <section data-scope-root class="user-about" ref={elem => section = elem} classList={{ expanded: expanded(), overflowing: overflowing() }}>
      <h2>About</h2>
      <div class="card">
        <div class="text" ref={elem => box = elem} id="user-about-text">
          <div ref={elem => content = elem}>
            <Markdown text={props.text} />
          </div>
        </div>
        <Show when={overflowing()}>
          <button class="toggle" aria-expanded={expanded()} aria-controls="user-about-text" onClick={toggle}>
            <span class="visually-hidden">
              <Show when={expanded()} fallback="Read more">Show less</Show>
            </span>
            <ChevronDownIcon scoped class="icon" />
          </button>
        </Show>
      </div>
    </section>
  );
}

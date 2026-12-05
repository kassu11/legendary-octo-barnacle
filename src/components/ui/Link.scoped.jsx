import { A } from "@solidjs/router";
import { Show, splitProps } from "solid-js";
import "./Link.scoped.css";

/**
 * Inline text link with the gradient underline
 * @param {Object} props
 * @param {string} props.href
 * @param {boolean} [props.external] Opens the link in a new tab without the router
 */
export function Link(props) {
  const [local, scoping] = splitProps(props, ["external", "class"]);

  return (
    <Show when={local.external} fallback={
      <A {...scoping} scoped data-scope-root classList={{ "link": !local.class, [local.class]: !!local.class }} />
    }>
      <a {...scoping} data-scope-root classList={{ "link": !local.class, [local.class]: !!local.class }} target="_blank" rel="noreferrer" />
    </Show>
  );
}

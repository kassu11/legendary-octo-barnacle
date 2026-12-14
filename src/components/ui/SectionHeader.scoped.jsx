import { splitProps } from "solid-js";
import { A } from "@solidjs/router";
import { ArrowRightIcon } from "@/assets/icons.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import "./SectionHeader.scoped.css";

/**
 * Section title and "View all" link
 * @param {Object} props
 * @param {string} props.href
 * @param {string} props.title
 * @param {boolean} [props.noScroll] Keeps the scroll position when the links open
 */
export function SectionHeader(props) {
  const [local, scoping] = splitProps(props, ["href", "title", "class", "noScroll"]);

  return (
    <div {...scoping} data-scope-root classList={{ "section-header": !local.class, [local.class]: !!local.class }}>
      <h2>
        <Link href={local.href} noScroll={local.noScroll}>{local.title}</Link>
      </h2>
      <A scoped href={local.href} noScroll={local.noScroll} class="view-all">
        <span>View all</span>
        <ArrowRightIcon scoped />
      </A>
    </div>
  );
}

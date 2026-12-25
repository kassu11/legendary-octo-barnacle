import { splitProps } from "solid-js";
import { A } from "@solidjs/router";
import { ArrowRightIcon } from "@/assets/icons.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import "./SectionHeader.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

/**
 * Section title and "View all" link
 * @param {Object} props
 * @param {string} props.href
 * @param {string} props.title
 * @param {boolean} [props.subNavigation] The links open a tab of the same page, so the page is scrolled only to its sub navigation
 */
export function SectionHeader(props) {
  const [local, scoping] = splitProps(props, ["href", "title", "class", "subNavigation"]);

  const handleClick = e => {
    if (local.subNavigation) scrollToSubNavigationOnOpen(e.currentTarget.pathname);
  };

  return (
    <div {...scoping} data-scope-root classList={{ "section-header": !local.class, [local.class]: !!local.class }}>
      <h2>
        <Link href={local.href} noScroll={local.subNavigation} onClick={handleClick}>{local.title}</Link>
      </h2>
      <A scoped href={local.href} noScroll={local.subNavigation} onClick={handleClick} class="view-all">
        <span>View all</span>
        <ArrowRightIcon scoped />
      </A>
    </div>
  );
}

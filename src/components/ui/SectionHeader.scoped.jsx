import { splitProps } from "solid-js";
import { A } from "@solidjs/router";
import { ArrowRightIcon } from "@/assets/icons.jsx";
import "./SectionHeader.scoped.css";

export function SectionHeader(props) {
  const [local, scoping] = splitProps(props, ["href", "title", "class"]);

  return (
    <div {...scoping} data-scope-root classList={{ "section-header": !local.class, [local.class]: !!local.class }}>
      <h2>
        <A href={local.href} class="link">{local.title}</A>
      </h2>
      <A scoped href={local.href} class="view-all">
        <span>View all</span>
        <ArrowRightIcon scoped />
      </A>
    </div>
  );
}

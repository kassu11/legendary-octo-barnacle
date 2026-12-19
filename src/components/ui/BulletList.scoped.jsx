import { splitProps } from "solid-js";
import "./BulletList.scoped.css";

export function BulletList(props) {
  const [local, scoping] = splitProps(props, ["class", "children"]);

  return (
    <ul {...scoping} data-scope-root classList={{ "bullet-list": !local.class, [local.class]: !!local.class }}>
      {local.children}
    </ul>
  );
}

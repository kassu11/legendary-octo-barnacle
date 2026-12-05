import { splitProps } from "solid-js";
import "./LoaderCircle.scoped.css";

export function LoaderCircle(props) {
  const [local, scoping] = splitProps(props, ["class"]);

  return (
    <span {...scoping} data-scope-root classList={{ "loader-circle": !local.class, [local.class]: !!local.class }} />
  );
}

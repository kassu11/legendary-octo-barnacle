import { splitProps } from "solid-js";
import "./Button.scoped.css";

export function Button(props) {
  const [local, rest] = splitProps(props, ["class", "choice", "children"]);
  return (
    <button {...rest} data-scope-root classList={{ button: !local.class, [local.class]: !!local.class, choice: local.choice }}>
      {local.children}
    </button>
  );
}

export function ButtonGroup(props) {
  return (
    <div classList={{ "button-group": true, scrollable: props.scrollable, "fill-on-mobile": props.fillOnMobile }} role="group" aria-label={props.label}>
      {props.children}
    </div>
  );
}

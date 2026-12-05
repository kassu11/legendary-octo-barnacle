import { Match, splitProps, Switch } from "solid-js";
import { CheckIcon, MinusIcon, PlusIcon } from "@/assets/icons.jsx";
import "./Checkbox.scoped.css";

export function Checkbox(props) {
  const [local, scoping] = splitProps(props, ["checked", "radio", "exclude", "include", "class"]);

  return (
    <div {...scoping} data-scope-root classList={{ checkbox: !local.class, [local.class]: !!local.class, checked: local.checked, radio: local.radio, exclude: local.exclude, include: local.include }}>
      <Switch>
        <Match when={local.exclude}>
          <MinusIcon scoped />
        </Match>
        <Match when={local.include}>
          <PlusIcon scoped />
        </Match>
        <Match when={local.checked}>
          <CheckIcon scoped />
        </Match>
      </Switch>
    </div>
  );
}


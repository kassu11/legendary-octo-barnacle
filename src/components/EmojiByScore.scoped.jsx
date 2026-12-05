import { Match, splitProps, Switch } from "solid-js";
import "./EmojiByScore.scoped.css";
import { asserts } from "@/utils/utils.js";
import { HappyFaceIcon, NeutralFaceIcon, SadFaceIcon } from "@/assets/icons.jsx";

export default function EmojiByScore(props) {
  asserts.assertTruthy("score" in props, "Score is missing");

  const [local, scoping] = splitProps(props, ["score", "class"]);

  return (
    <Switch>
      <Match when={local.score >= 75}>
        <HappyFaceIcon scoped {...scoping} data-scope-root classList={{ "emoji-by-score": !local.class, [local.class]: !!local.class, good: true }} />
      </Match>
      <Match when={local.score >= 60}>
        <NeutralFaceIcon scoped {...scoping} data-scope-root classList={{ "emoji-by-score": !local.class, [local.class]: !!local.class, average: true }} />
      </Match>
      <Match when={local.score >= 0}>
        <SadFaceIcon scoped {...scoping} data-scope-root classList={{ "emoji-by-score": !local.class, [local.class]: !!local.class, bad: true }} />
      </Match>
    </Switch>
  );
}

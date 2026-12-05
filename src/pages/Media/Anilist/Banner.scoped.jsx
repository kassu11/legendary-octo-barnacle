import { Show, splitProps } from "solid-js";
import "./Banner.scoped.css";

export const MediaBanner = (props) => {
  const [local, scoping] = splitProps(props, ["src", "loading", "class"]);

  return (
    <Show when={local.src}>
      <div {...scoping} data-scope-root classList={{ "media-banner": !local.class, [local.class]: !!local.class, loading: local.loading }}>
        <img src={local.src} alt="Banner" />
      </div>
    </Show>
  );
};

import { batch, createRenderEffect, createSignal, onCleanup, Show, splitProps, untrack } from "solid-js";
import "./ImageLoader.scoped.css";

const MAX_ACTIVE_LOADS = 25;
const MAX_LOAD_ATTEMPTS = 3;

const loadedSources = new Set();
const pendingLoads = [];
let activeLoadCount = 0;

export function ImageLoader(props) {
  const [local, scoping] = splitProps(props, ["src", "fadeIn", "waitBeforeFade", "class"]);
  const [loaderSrc, setLoaderSrc] = createSignal("");
  const [fadeIn, setFadeIn] = createSignal();

  createRenderEffect(() => {
    const src = local.src;

    if (!src) {
      return;
    }

    const requestTime = performance.now();
    const showImage = () => untrack(() => {
      const wait = local.waitBeforeFade;
      batch(() => {
        setFadeIn(local.fadeIn && (!wait || performance.now() - requestTime >= wait));
        setLoaderSrc(src);
      });
    });

    if (loadedSources.has(src)) {
      showImage();
      return;
    }

    onCleanup(queueImageLoad(src, showImage));
  });

  return (
    <Show when={loaderSrc() === local.src && local.src}>
      <div {...scoping} data-scope-root classList={{ "image-loader": !local.class, [local.class]: !!local.class, "fade-in": fadeIn() }} style={{ "background-image": `url("${local.src}")` }} />
    </Show>
  );
}

function startPendingLoads() {
  while (activeLoadCount < MAX_ACTIVE_LOADS && pendingLoads.length) {
    const load = pendingLoads.shift();
    const img = new Image();
    activeLoadCount++;

    img.addEventListener("load", () => {
      activeLoadCount--;
      loadedSources.add(load.src);
      if (!load.cancelled) {
        load.onLoad();
      }
      startPendingLoads();
    }, { once: true });

    img.addEventListener("error", () => {
      activeLoadCount--;
      load.attempts++;
      if (!load.cancelled && load.attempts < MAX_LOAD_ATTEMPTS) {
        pendingLoads.push(load);
      }
      startPendingLoads();
    }, { once: true });

    img.src = load.src;
  }
}

function queueImageLoad(src, onLoad) {
  const load = { src, onLoad, attempts: 0, cancelled: false };
  pendingLoads.push(load);
  startPendingLoads();

  return () => {
    load.cancelled = true;
    const index = pendingLoads.indexOf(load);
    if (index !== -1) {
      pendingLoads.splice(index, 1);
    }
  };
}

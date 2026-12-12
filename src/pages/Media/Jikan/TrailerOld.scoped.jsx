import { Button } from "@/components/ui/Button.scoped.jsx";
import { createSignal, Match, Show, Switch } from "solid-js";
import "./TrailerOld.scoped.css";

export function TrailerOld(props) {
  const [open, setOpen] = createSignal(false);
  let dialog;

  return (
    <Show when={props.id}>
      <Button onClick={() => {
        dialog.showModal();
        setOpen(true);
      }}>Watch trailer</Button>
      <dialog class="trailer-dialog" onClose={() => setOpen(false)} ref={elem => dialog = elem} onClick={e => e.target === dialog && dialog.close()}>
        <div class="wrapper">
          <Show when={open()}>
            <Switch>
              <Match when={props.site === "youtube"}>
                <iframe src={"https://www.youtube-nocookie.com/embed/" + props.id + "?enablejsapi=1&wmode=opaque&autoplay=1"} frameborder="0" allowFullScreen></iframe>
              </Match>
            </Switch>
          </Show>
          <form method="dialog" class="close">
            <Button>Close trailer</Button>
          </form>
        </div>
      </dialog>
    </Show>
  );
}

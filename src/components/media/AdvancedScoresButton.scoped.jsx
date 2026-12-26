import { createSignal, For, splitProps } from "solid-js";
import { Portal } from "solid-js/web";
import { ChartIcon } from "@/assets/icons.jsx";
import Score from "@/components/media/Score.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { Drawer } from "@/components/ui/Drawer.scoped.jsx";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import "./AdvancedScoresButton.scoped.css";

/**
 * Chart icon button for the advanced scores of a media list entry.
 * Hover shows every score, click opens the same scores: a drawer on narrow screens, a modal on wide screens.
 *
 * @param {Object} props
 * @param {[string, number][]} props.scores Category names with their scores
 * @param {string} [props.scoreFormat] Score format of the entry owner, defaults to POINT_10_DECIMAL
 */
export function AdvancedScoresButton(props) {
  const [local, scoping] = splitProps(props, ["scores", "scoreFormat", "class"]);
  const [open, setOpen] = createSignal(false);
  const isNarrow = useMediaQuery("(width < 40em)");

  const openScores = e => {
    if (!e.currentTarget.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };

  return (
    <button {...scoping} data-scope-root type="button" classList={{ "advanced-scores-button": !local.class, [local.class]: !!local.class }} aria-label="Open advanced scores" onClick={openScores}>
      <ChartIcon scoped />
      <Tooltip placements={["top", "bottom"]}>
        <ScoreList scores={local.scores} scoreFormat={local.scoreFormat} />
      </Tooltip>
      <Portal>
        <div class="scores-dialog" onClick={e => e.stopPropagation()}>
          <Drawer open={open()} onClose={() => setOpen(false)} label="Advanced scores" title="Advanced scores" closeButton centered={!isNarrow()}>
            <div class="scores-content">
              <ScoreList scores={local.scores} scoreFormat={local.scoreFormat} />
            </div>
          </Drawer>
        </div>
      </Portal>
    </button>
  );
}

function ScoreList(props) {
  return (
    <ul class="scores">
      <For each={props.scores}>{([name, score]) => (
        <li>
          <span class="name">{name}</span>
          <Score highlight score={score} format={props.scoreFormat || "POINT_10_DECIMAL"} />
        </li>
      )}</For>
    </ul>
  );
}

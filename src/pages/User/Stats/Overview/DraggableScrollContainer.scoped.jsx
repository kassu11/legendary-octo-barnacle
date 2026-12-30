import "./DraggableScrollContainer.scoped.css";

export function DraggableScrollContainerScoped(props) {
  let xStart = 0;
  let xScroll = 0;
  let xPrev = NaN;
  let dragged = false;
  let scrollContainer;

  return (
    <div classList={{ "scroll-line-chart": !props.bars, "scroll-bar-chart": props.bars }} ref={elem => {
      scrollContainer = elem;
      props.ref?.(elem);
    }} on:click={e => {
      if (dragged) e.preventDefault();
    }} onMouseDown={() => dragged = false} onMouseMove={e => {
      if (e.buttons === 1) {
        e.preventDefault();
        const xDelta = e.clientX - xStart;
        if (Math.abs(xDelta) > 4) dragged = true;
        xPrev = e.clientX;
        scrollContainer.style.userSelect = "none";
        scrollContainer.scrollTo(xScroll - xDelta, 0);
      } else {
        scrollContainer.style.userSelect = null;
        xStart = e.clientX;
        xScroll = scrollContainer.scrollLeft;

        const xDelta = e.clientX - xPrev;
        xPrev = NaN;
        if (Math.abs(xDelta) > .1) {
          const momentum = (start, time, deltaMomentum) => {
            if (Math.abs(deltaMomentum) < 0.5) {
              return;
            }
            scrollContainer.scrollBy(-deltaMomentum * 2, 0);
            requestAnimationFrame((t) => momentum(start, t, (deltaMomentum * (time - start < 200 ? 0.99 : 0.95))));
          }
          requestAnimationFrame((t) => momentum(t, t, xDelta));
        }
      }
    }}>
      {props.children}
    </div>
  );
}

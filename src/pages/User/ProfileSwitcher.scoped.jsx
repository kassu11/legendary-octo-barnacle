import { A, useLocation, useNavigate } from "@solidjs/router";
import { batch, createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import { ArrowLeftRightIcon, CloseIcon, GripVerticalIcon, PinIcon, UserIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { Checkbox } from "@/components/ui/Checkbox.scoped.jsx";
import { profileSwitcherPinned, setProfileSwitcherPinned, setVisitedProfiles, visitedProfiles } from "@/state/globalState.js";
import { useResponsive } from "@/state/providers.js";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";
import "./ProfileSwitcher.scoped.css";

const HOLD_DELAY = 500;
const HIDE_SCROLL_DISTANCE = 200;

/**
 * Floating button that shows the open profile and switches to the same page of the next visited profile. Holding it opens the list of the visited profiles.
 * @param {Object} props
 * @param {string} props.userName Name of the open profile from the url
 */
export function ProfileSwitcher(props) {
  const currentIndex = createMemo(() => visitedProfiles().findIndex(profile => profile.name.toLowerCase() === props.userName.toLowerCase()));
  const nextProfile = () => {
    const profiles = visitedProfiles();
    const nextIndex = (currentIndex() + 1) % profiles.length;
    return nextIndex === currentIndex() ? undefined : profiles[nextIndex];
  };

  return (
    <Show when={nextProfile()}>
      <SwitcherControls currentProfile={visitedProfiles()[currentIndex()]} nextProfile={nextProfile()} currentIndex={currentIndex()} />
    </Show>
  );
}

function SwitcherControls(props) {
  const { isTouch } = useResponsive();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = createSignal(false);
  const [scrolledDown, setScrolledDown] = createSignal(false);
  let root;
  let switchButton;
  let list;

  const profileUrl = profile => {
    const [, , , ...subPath] = location.pathname.slice(__BASE__.length).split("/");
    return ["/user", profile.name, ...subPath].join("/") + location.search + location.hash;
  };

  // The overview and stats of the profiles are compared at the same scroll position, the other tabs are lists that start from the top
  const showListStart = url => {
    const { pathname } = new URL(url, window.location.href);
    if (/\/user\/[^/]+\/(?!\w+\/stats)/.test(pathname)) scrollToSubNavigationOnOpen(pathname);
  };

  let holdTimeout;
  let openedByHold = false;
  const openByHold = () => {
    openedByHold = true;
    setOpen(true);
  };
  const stopHold = () => clearTimeout(holdTimeout);
  const startHold = e => {
    openedByHold = false;
    stopHold();
    if (e.button === 0 && !open()) holdTimeout = setTimeout(openByHold, HOLD_DELAY);
  };
  const handleContextMenu = e => {
    e.preventDefault();
    openByHold();
  };
  const handleKeyDown = e => {
    if (e.key !== "ArrowUp") return;
    e.preventDefault();
    setOpen(true);
  };
  const handleClick = e => {
    stopHold();
    // Releasing the hold also clicks the button. Keyboard clicks have no detail
    if (openedByHold && e.detail) return;
    if (open()) return setOpen(false);
    const url = profileUrl(props.nextProfile);
    showListStart(__BASE__ + url);
    navigate(url, { replace: true, scroll: false });
  };

  const removeProfile = id => setVisitedProfiles(profiles => profiles.filter(profile => profile.id !== id));

  const moveProfile = (from, to) => setVisitedProfiles(profiles => {
    if (to < 0 || to >= profiles.length || from === to) return profiles;
    return profiles.toSpliced(from, 1).toSpliced(to, 0, profiles[from]);
  });

  const [drag, setDrag] = createSignal();
  let dragController;
  const stopDrag = () => {
    dragController?.abort();
    setDrag(undefined);
  };
  const dropProfile = () => {
    const { from, to } = drag();
    batch(() => {
      stopDrag();
      moveProfile(from, to);
    });
  };
  const startDrag = (e, from) => {
    if (e.button !== 0 || drag()) return;
    const { pointerId, clientY: startY } = e;
    const startScroll = list.scrollTop;
    const rowHeight = list.children[from].offsetHeight;
    const lastIndex = visitedProfiles().length - 1;
    const updateDrag = y => {
      const distance = y - startY + list.scrollTop - startScroll;
      const offset = Math.min(Math.max(distance, -from * rowHeight), (lastIndex - from) * rowHeight);
      setDrag({ from, to: from + Math.round(offset / rowHeight), offset, rowHeight });
    };
    updateDrag(startY);

    dragController = new AbortController();
    const { signal } = dragController;
    window.addEventListener("pointermove", e => e.pointerId === pointerId && updateDrag(e.clientY), { signal });
    window.addEventListener("pointerup", e => e.pointerId === pointerId && dropProfile(), { signal });
    window.addEventListener("pointercancel", e => e.pointerId === pointerId && stopDrag(), { signal });
  };
  const rowTranslate = index => {
    if (!drag()) return undefined;
    const { from, to, offset, rowHeight } = drag();
    if (index === from) return `0 ${offset}px`;
    if (index > from && index <= to) return `0 ${-rowHeight}px`;
    if (index < from && index >= to) return `0 ${rowHeight}px`;
    return undefined;
  };
  const handleMoveKeyDown = (e, index) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const handle = e.currentTarget;
    moveProfile(index, e.key === "ArrowUp" ? index - 1 : index + 1);
    // Moving the row in the DOM drops the focus
    handle.focus();
  };

  // Pages also scroll themselves when they open, and only the scrolling of the user hides the button
  let scrolledByUser = false;
  let previousY = window.scrollY;
  const markUserScroll = () => scrolledByUser = true;
  const updateScrolledDown = () => {
    const y = window.scrollY;
    if (scrolledByUser && y !== previousY) setScrolledDown(y > previousY && y > HIDE_SCROLL_DISTANCE);
    previousY = y;
  };
  createEffect(on(() => location.pathname, () => {
    scrolledByUser = false;
    setScrolledDown(false);
    setOpen(false);
  }, { defer: true }));

  const controller = new AbortController();
  const { signal } = controller;
  for (const event of ["wheel", "touchmove", "pointerdown", "keydown"]) {
    window.addEventListener(event, markUserScroll, { passive: true, signal });
  }
  window.addEventListener("scroll", updateScrolledDown, { passive: true, signal });
  window.addEventListener("pointerdown", e => {
    if (open() && !root.contains(e.target)) setOpen(false);
  }, { signal });
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !open()) return;
    if (drag()) return stopDrag();
    setOpen(false);
    switchButton.focus();
  }, { signal });
  onCleanup(() => {
    controller.abort();
    dragController?.abort();
    stopHold();
  });

  return (
    <div
      data-scope-root
      class="profile-switcher"
      classList={{ hidden: scrolledDown() && !profileSwitcherPinned() && !open() }}
      style={{ "--user-profile-color": props.currentProfile?.color }}
      ref={elem => root = elem}
    >
      <button
        class="switch-button"
        ref={elem => switchButton = elem}
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        aria-label={"Quick switch to " + props.nextProfile.name}
        aria-haspopup="dialog"
        aria-expanded={open()}
      >
        <Show when={props.currentProfile} fallback={<UserIcon scoped class="unknown" />}>
          <img src={props.currentProfile.avatar} alt="" draggable={false} />
        </Show>
        <span class="badge">
          <ArrowLeftRightIcon scoped />
        </span>
        <Show when={!isTouch() && !open()}>
          <Tooltip placements={["left", "top"]}>Quick switch to {props.nextProfile.name}, hold to edit</Tooltip>
        </Show>
      </button>

      <div class="menu" classList={{ open: open() }} role="dialog" aria-label="Quick switch profiles">
        <h2>Quick switch profiles</h2>
        <ul ref={elem => list = elem} classList={{ sorting: !!drag() }}>
          <For each={visitedProfiles()}>{(profile, index) => (
            <li
              classList={{ current: index() === props.currentIndex, dragging: index() === drag()?.from }}
              style={{ "--user-profile-color": profile.color, translate: rowTranslate(index()) }}
            >
              <button
                class="move"
                onPointerDown={e => startDrag(e, index())}
                onKeyDown={e => handleMoveKeyDown(e, index())}
                aria-label={`Move ${profile.name}, position ${index() + 1} of ${visitedProfiles().length}. Use the up and down arrow keys`}
              >
                <GripVerticalIcon scoped class="icon" />
              </button>
              <A scoped replace noScroll draggable={false} class="profile" href={profileUrl(profile)} aria-current={index() === props.currentIndex ? "true" : undefined} onClick={e => {
                setOpen(false);
                showListStart(e.currentTarget.href);
              }}>
                <img src={profile.avatar} alt="" draggable={false} />
                <span class="name">{profile.name}</span>
              </A>
              <button class="remove" onClick={() => removeProfile(profile.id)} aria-label={"Remove " + profile.name}>
                <CloseIcon scoped />
              </button>
            </li>
          )}</For>
        </ul>
        <button class="pin" onClick={() => setProfileSwitcherPinned(!profileSwitcherPinned())} aria-pressed={profileSwitcherPinned()}>
          <PinIcon scoped class="icon" />
          <span class="label">Always visible</span>
          <Checkbox checked={profileSwitcherPinned()} />
        </button>
      </div>
    </div>
  );
}

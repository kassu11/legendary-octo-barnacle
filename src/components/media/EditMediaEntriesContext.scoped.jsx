import { batch, createSignal, For, Show } from "solid-js";
import ScoreInput from "@/components/media/ScoreInput.scoped";
import { FavouriteToggle } from "@/components/FavouriteToggle.scoped.jsx";
import { FilterGroup } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect } from "@/components/filters/FilterSelect.scoped.jsx";
import { BookOpenIcon, CloseIcon, EndDateIcon, ListIcon, PrivateIcon, ProgressIcon, RepeatOutlineIcon, ScoreIcon, StartDateIcon, StatusIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./EditMediaEntriesContext.scoped.css";
import { EditMediaEntriesContext } from "@/state/providers.js";
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";
import { authUserData, storeGlobalEditedMedia } from "@/state/globalState";

function formState(auth, initialData) {
  asserts.assertTruthy(!initialData || auth, "Should not be able to edit if not authenticated");
  const [score, setScore] = createSignal();
  const [advancedScores, setAdvancedScores] = createSignal();
  const [advancedScoresEnabled, setAdvancedScoresEnabled] = createSignal();
  const [advancedScoring, setAdvancedScoring] = createSignal();
  const [customLists, setCustomLists] = createSignal();
  const [mediaCustomLists, setMediaCustomLists] = createSignal();
  const [status, setStatus] = createSignal(undefined, { equals: false });
  const [format, setFormat] = createSignal();
  const [isFavourite, setIsFavourite] = createSignal();
  const [progress, setProgress] = createSignal()
  const [progressVolumes, setProgressVolumes] = createSignal()
  const [maxProgress, setMaxProgress] = createSignal()
  const [startedAt, setStartedAt] = createSignal()
  const [completedAt, setCompletedAt] = createSignal()
  const [repeat, setRepeat] = createSignal()
  const [notes, setNotes] = createSignal()
  const [like, setLike] = createSignal()
  const [hideFromStatus, setHideFromStatus] = createSignal()
  const [mediaPrivate, setMediaPrivate] = createSignal()

  function setState(auth, data) {
    batch(() => {
      setFormat(auth?.data.mediaListOptions.scoreFormat);
      // setFormat("POINT_10")
      // setFormat("POINT_100")
      // setFormat("POINT_10_DECIMAL")
      // setFormat("POINT_5")
      // setFormat("POINT_3")
      setAdvancedScoresEnabled(() => {
        if (data?.type === "ANIME") {
          return auth?.data.mediaListOptions.animeList.advancedScoringEnabled;
        } else if (data?.type === "MANGA") {
          return auth?.data.mediaListOptions.mangaList.advancedScoringEnabled;
        }
        return false;
      });
      setAdvancedScoring(() => {
        if (data?.type === "ANIME") {
          return auth?.data.mediaListOptions.animeList.advancedScoring || [];
        } else if (data?.type === "MANGA") {
          return auth?.data.mediaListOptions.mangaList.advancedScoring || [];
        }
        return [];
      });
      setCustomLists(() => {
        if (data?.type === "ANIME") {
          return auth?.data.mediaListOptions.animeList.customLists || [];
        } else if (data?.type === "MANGA") {
          return auth?.data.mediaListOptions.mangaList.customLists || [];
        } 
        return [];
      });

      setScore(data?.mediaListEntry?.score ?? "");
      setAdvancedScores(data?.mediaListEntry?.advancedScores ?? {});
      setStatus(data?.mediaListEntry?.status ?? "none");
      setProgress(data?.mediaListEntry?.progress ?? "");
      setProgressVolumes(data?.mediaListEntry?.progressVolumes ?? "")
      setMaxProgress(data?.episodes ?? data?.chapters ?? null);
      setStartedAt(formatDateToInput(data?.mediaListEntry?.startedAt));
      setCompletedAt(formatDateToInput(data?.mediaListEntry?.completedAt));
      setRepeat(data?.mediaListEntry?.repeat ?? "");
      setNotes(data?.mediaListEntry?.notes || "");
      setIsFavourite(data?.isFavourite || false);
      setMediaPrivate(data?.mediaListEntry?.private || false);
      setHideFromStatus(data?.mediaListEntry?.hiddenFromStatusLists || false);
      setMediaCustomLists(data?.mediaListEntry?.customLists || {});
    });
  }

  setState(auth, initialData);

  return [{ 
    score, setScore, 
    advancedScores, setAdvancedScores,
    advancedScoresEnabled, setAdvancedScoresEnabled,
    advancedScoring, setAdvancedScoring,
    customLists, setCustomLists,
    mediaCustomLists, setMediaCustomLists,
    status, setStatus,
    format, setFormat,
    progress, setProgress,
    volumeProgress: progressVolumes, setvolumeProgress: setProgressVolumes,
    maxProgress, setMaxProgress,
    startedAt, setStartedAt,
    completedAt, setCompletedAt,
    isFavourite, setIsFavourite,
    repeat, setRepeat,
    notes, setNotes,
    like, setLike,
    hideFromStatus, setHideFromStatus,
    mediaPrivate, setMediaPrivate,
  }, setState];
}

const SLIDE_DURATION = 250;
const CLOSE_DRAG_DISTANCE = 100;

export function EditMediaEntriesProvider(props) {
  const [mediaListEntry, setMediaListEntry] = createSignal(undefined);
  const [mutates, setMutates] = createSignal(undefined);
  const [state, setState] = formState();
  let editor, warning;

  const handleSubmit = async e => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    closeEditor();
    const form = formData.entries().reduce((acc, [key, val]) => {
      if (Array.isArray(acc[key])) {
        acc[key].push(val || null);
      } else if(key in acc) {
        acc[key] = [acc[key], val || null];
      } else {
        acc[key] = val || null;
      }

      return acc;
    }, {});

    const changes = {}
    if (Number.isNaN(+form.progress) === false && form.progress != (mediaListEntry().mediaListEntry?.progress || 0)) {
      changes.progress = Number(form.progress);
    }
    if (Number.isNaN(+form.progressVolumes) === false && form.progressVolumes != (mediaListEntry().mediaListEntry?.progressVolumes || 0)) {
      changes.progressVolumes = Number(form.progressVolumes);
    }
    if (Number.isNaN(+form.score) === false && form.score != (mediaListEntry().mediaListEntry?.score || 0)) {
      changes.score = Number(form.score);
    }
    if (Number.isNaN(+form.repeat) === false && form.repeat != (mediaListEntry().mediaListEntry?.repeat || 0)) {
      changes.repeat = Number(form.repeat);
    }

    if (state.advancedScoresEnabled()) {
      const inputValues = state.advancedScoring().map((_, i) => form["advanced-scores-" + i]);
      const numbers = inputValues.map(val => Number(val || 0));
      const valid = !numbers.some(Number.isNaN);
      const serverValues = Object.values(mediaListEntry().mediaListEntry?.advancedScores || {})
      const hasChanges = numbers.some((num, i) => num != serverValues[i]);
      if (valid && hasChanges) {
        changes.advancedScores = numbers;
      }
    }

    asserts.assertTruthy(state.status() != "none" || mediaListEntry().mediaListEntry?.score == null, "Replacing current status with default none value");

    if (!(state.status() == "none" || mediaListEntry().mediaListEntry?.status == state.status())) {
      changes.status = state.status();
    }
    if ((form.startedAt || "") != formatDateToInput(mediaListEntry().mediaListEntry?.startedAt)) {
      if (!form.startedAt) {
        changes.startedAt = null;
      } else {
        const [year, month, day] = form.startedAt.split("-");
        changes.startedAt = { year, month, day };
      }
    }
    if ((form.completedAt || "") != formatDateToInput(mediaListEntry().mediaListEntry?.completedAt)) {
      if (!form.completedAt) {
        changes.completedAt = null;
      } else {
        const [year, month, day] = form.completedAt.split("-");
        changes.completedAt = { year, month, day };
      }
    }
    if (form.notes != mediaListEntry().mediaListEntry?.notes) {
      changes.notes = form.notes;
    }
    const customLists = state.customLists().filter(listName => state.mediaCustomLists()[listName]);
    const savedCustomLists = mediaListEntry().mediaListEntry?.customLists;
    if (savedCustomLists ? state.customLists().some(listName => !!savedCustomLists[listName] !== customLists.includes(listName)) : customLists.length > 0) {
      changes.customLists = customLists;
    }
    if (state.hideFromStatus() != (mediaListEntry().mediaListEntry?.hiddenFromStatusLists ?? false)) {
      changes.hiddenFromStatusLists = state.hideFromStatus();
    }
    if (state.mediaPrivate() != (mediaListEntry().mediaListEntry?.private ?? false)) {
      changes.private = state.mediaPrivate();
    }

    if (e.submitter.type === "submit") {
      // Send changes to anilist
      if (Object.keys(changes).length > 0) {
        changes.mediaId = mediaListEntry().id;
        for (const [key, value] of Object.entries(changes)) {
          asserts.assertTruthy(Number.isNaN(value) === false, `Key "${key}" is NaN`);
        }

        // Anilist doesn't create activity from private entries, so the entry is made public only after the update
        const silent = e.submitter.value === "silent" && !state.mediaPrivate();
        const variables = silent ? { ...changes, private: true } : changes;
        const fetcher = createAnilistFetcher(queries.anilistMutateMedia, variables, AbortSignal.timeout(30_000));
        const res = await fetcherToFetch(fetcher);
        if (res.status === 200) {
          const json = await res.json();
          let entry = json.data.SaveMediaListEntry;
          if (silent) {
            const publicFetcher = createAnilistFetcher(queries.anilistMutateMedia, { mediaId: changes.mediaId, private: false }, AbortSignal.timeout(30_000));
            const publicRes = await fetcherToFetch(publicFetcher);
            if (publicRes?.status === 200) {
              const publicJson = await publicRes.json();
              entry = publicJson.data.SaveMediaListEntry;
            } else {
              addApplicationNotification({ type: "error", message: "Media updates were saved, but the entry was left private", duration: 30_000 });
            }
          }
          batch(() => {
            mutates()?.mutateMedia?.(entry);
            storeGlobalEditedMedia(entry.mediaId, entry);
          });
        } else {
          addApplicationNotification({ type: "error", message: "Failed to save media updates", duration: 30_000 });
        }
      }
    } 
  } 

  const isBottomSheet = () => window.matchMedia("(width < 40em)").matches;
  const slide = (from, to, easing, fill) => editor.animate({ translate: [from, to] }, { duration: SLIDE_DURATION, easing, fill });
  const fadeBackdrop = (from, to, fill) => editor.animate({ opacity: [from, to] }, { duration: SLIDE_DURATION, pseudoElement: "::backdrop", fill });

  let closing = false;
  const closeEditor = async () => {
    if (closing || !editor.open) return;
    if (!isBottomSheet()) return editor.close();
    closing = true;
    const from = editor.style.translate || "0 0";
    editor.style.translate = "";
    // Fill keeps the editor hidden until it's closed, the animations are removed after closing
    const animations = [fadeBackdrop(1, 0, "forwards"), slide(from, "0 100%", "ease-in", "forwards")];
    await animations[1].finished.catch(() => {});
    editor.close();
    animations.forEach(animation => animation.cancel());
    closing = false;
  };

  let pointerDownOnBackdrop = false;
  const handleEditorPointerDown = e => pointerDownOnBackdrop = e.target === editor;
  const handleEditorClick = e => {
    if (pointerDownOnBackdrop && e.target === editor) closeEditor();
  };
  const handleEditorCancel = e => {
    e.preventDefault();
    closeEditor();
  };

  let dragStartY;
  const dragDistance = e => Math.max(0, e.clientY - dragStartY);
  const handleDragStart = e => {
    if (!isBottomSheet() || e.button !== 0 || e.target.closest("button, label, a")) return;
    e.preventDefault();
    dragStartY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handleDragMove = e => {
    if (dragStartY === undefined) return;
    editor.style.translate = `0 ${dragDistance(e)}px`;
  };
  const handleDragEnd = e => {
    if (dragStartY === undefined) return;
    const distance = dragDistance(e);
    dragStartY = undefined;
    if (distance > CLOSE_DRAG_DISTANCE) return closeEditor();
    editor.style.translate = "";
    slide(`0 ${distance}px`, "0 0", "ease-out");
  };

  const handleStatusChange = ({ status }) => {
    const value = status.at(-1);
    // Status can't be removed, this sets the select back to the current status
    if (!value) return state.setStatus(current => current);

    batch(() => {
      state.setStatus(value);
      if (value === "CURRENT" || value === "COMPLETED") {
        if (state.startedAt() === "") {
          state.setStartedAt(new Date().toISOString().substring(0, 10));
        }
      }
      if (value === "COMPLETED") {
        if ((state.progress() === "" || state.progress() == 0) && state.maxProgress() > 0) {
          state.setProgress(state.maxProgress());
        }
        if ((state.volumeProgress() === "" || state.volumeProgress() == 0) && mediaListEntry().volumes > 0) {
          state.setvolumeProgress(mediaListEntry().volumes);
        }
        if (state.completedAt() === "") {
          state.setCompletedAt(new Date().toISOString().substring(0, 10));
        }
      }
    });
  };

  const statusOptions = () => [
    { id: "COMPLETED", description: "Completed" },
    { id: "CURRENT", description: mediaListEntry().type === "MANGA" ? "Reading" : "Watching" },
    { id: "DROPPED", description: "Dropped" },
    { id: "PAUSED", description: "Paused" },
    { id: "PLANNING", description: "Planning" },
    { id: "REPEATING", description: mediaListEntry().type === "MANGA" ? "Rereading" : "Rewatching" },
  ];

  // List names can start with "-", which the select reads as an excluded token, so the lists use their index as the id
  const listOptions = () => [
    { id: "hidden", description: "Hide from status lists" },
    ...state.customLists().map((listName, i) => ({ id: "list-" + i, description: listName })),
  ];
  const listValues = () => {
    const values = state.hideFromStatus() ? ["hidden"] : [];
    state.customLists().forEach((listName, i) => {
      if (state.mediaCustomLists()[listName]) values.push("list-" + i);
    });
    return values;
  };
  const handleListsChange = ({ lists }) => {
    batch(() => {
      state.setHideFromStatus(lists.includes("hidden"));
      state.setMediaCustomLists(Object.fromEntries(state.customLists().map((listName, i) => [listName, lists.includes("list-" + i)])));
    });
  };

  /**
   * @param {Object} defaultData - Default filler values for media editor
   * @param {number} defaultData.id - Media id
   * @param {undefined|number} defaultData.score - Default score
   * @param {Object} mutate - Default score
   * @param {undefined|Function} mutate.setIsFavourite
   * @param {undefined|Function} mutate.mutateMedia
   * @param {undefined|Function} mutate.deteleMedia
   */
  async function openEditor(defaultData, mutate) {
    asserts.assertTruthy("id" in defaultData, "Missing editor id");

    batch(() => {
      setMediaListEntry(defaultData);
      setMutates(mutate);
      setState(authUserData(), defaultData);
    });

    editor.showModal();
    if (isBottomSheet()) {
      slide("0 100%", "0 0", "ease-out");
      fadeBackdrop(0, 1);
    }

    const fetcher = createAnilistFetcher(queries.mediaListEntry, { mediaId: defaultData.id }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res.status === 200) {
      const json = await res.json();
      batch(() => {
        setMediaListEntry(json.data.Media);
        setState(authUserData(), json.data.Media);
      });
    } else {
      addApplicationNotification({ type: "error", message: "Failed to load media data", duration: 30_000 });
    }
  }

  const progressLabel = () => mediaListEntry().type === "MANGA" ? "Chapters" : "Episodes";
  const repeatLabel = () => mediaListEntry().type === "MANGA" ? "Rereads" : "Rewatches";

  return (
    <EditMediaEntriesContext.Provider value={{ openEditor }}>
      <dialog ref={elem => editor = elem} class="media-editor" onPointerDown={handleEditorPointerDown} onClick={handleEditorClick} onCancel={handleEditorCancel}>
        <Show when={mediaListEntry()}>
          <form method="dialog" onSubmit={handleSubmit}>
            <header class="modal-header" onPointerDown={handleDragStart} onPointerMove={handleDragMove} onPointerUp={handleDragEnd} onPointerCancel={handleDragEnd}>
              <Show when={mediaListEntry().bannerImage}>
                <img src={mediaListEntry().bannerImage} class="banner" alt="Banner" />
              </Show>
              <span class="sheet-handle" />
              <Show when={mediaListEntry().coverImage?.large}>
                <img src={mediaListEntry().coverImage.large} class="cover" alt="Cover" />
              </Show>
              <div class="info">
                <h2 class="line-clamp">{mediaListEntry().title?.userPreferred}</h2>
                <div class="actions">
                  <FavouriteToggle
                    scoped
                    class="favourite"
                    checked={state.isFavourite()}
                    idType={mediaListEntry().type}
                    variableId={mediaListEntry().id}
                    onChange={state.setIsFavourite}
                    mutateCache={(isFavourite, variables) => {
                      mutates()?.setIsFavourite?.(isFavourite, variables);
                    }} />
                  <button type="button" class="private-toggle" classList={{ active: !!state.mediaPrivate() }} aria-pressed={!!state.mediaPrivate()} aria-label="Private" onClick={() => state.setMediaPrivate(isPrivate => !isPrivate)}>
                    <PrivateIcon scoped />
                    <Tooltip placements={["bottom", "top"]}>Private entry, other users can't see it</Tooltip>
                  </button>
                </div>
              </div>
              <button type="button" class="close-button" aria-label="Close editor" onClick={closeEditor}>
                <CloseIcon scoped />
              </button>
            </header>
            <div class="modal-content">
              <FilterGroup title="Entry">
                <FilterSelect
                  radio
                  localValue
                  param="status"
                  button="Status"
                  icon={<StatusIcon />}
                  each={statusOptions()}
                  value={state.status() === "none" ? [] : [state.status()]}
                  setSearchParams={handleStatusChange}
                />
                <div class="field" classList={{ empty: !state.score() }}>
                  <span class="icon"><ScoreIcon /></span>
                  <span class="name">Score</span>
                  <ScoreInput scoped class="score-input" compact aria-label="Score" value={state.score()} onChange={state.setScore} format={state.format()} />
                </div>
                <label class="field" classList={{ empty: !state.progress() }}>
                  <span class="icon"><ProgressIcon /></span>
                  <span class="name">{progressLabel()}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    name="progress"
                    min="0"
                    max={state.maxProgress()}
                    placeholder={state.maxProgress() ? "0 / " + state.maxProgress() : "0"}
                    value={state.progress()}
                    onChange={e => state.setProgress(Math.max(0, Math.min(+e.target.value, state.maxProgress() ?? Infinity)))}
                    onBlur={e => e.target.value = state.progress()}
                    onBeforeInput={e => {
                      if (e.data?.toLowerCase().includes("e")) {
                        e.preventDefault();
                      }
                    }}
                  />
                </label>
                <Show when={mediaListEntry().type === "MANGA"}>
                  <label class="field" classList={{ empty: !state.volumeProgress() }}>
                    <span class="icon"><BookOpenIcon /></span>
                    <span class="name">Volumes</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      name="progressVolumes"
                      min="0"
                      max={mediaListEntry().volumes}
                      placeholder={mediaListEntry().volumes ? "0 / " + mediaListEntry().volumes : "0"}
                      value={state.volumeProgress()}
                      onChange={e => state.setvolumeProgress(Math.max(0, Math.min(+e.target.value, mediaListEntry().volumes ?? Infinity)))}
                      onBlur={e => e.target.value = state.volumeProgress()}
                      onBeforeInput={e => {
                        if (e.data?.toLowerCase().includes("e")) {
                          e.preventDefault();
                        }
                      }}
                    />
                  </label>
                </Show>
                <label class="field" classList={{ empty: !state.repeat() }}>
                  <span class="icon"><RepeatOutlineIcon /></span>
                  <span class="name">{repeatLabel()}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    name="repeat"
                    min="0"
                    placeholder="0"
                    value={state.repeat()}
                    onChange={e => state.setRepeat(Math.max(0, Math.min(+e.target.value, Number.MAX_SAFE_INTEGER)))}
                    onBlur={e => e.target.value = state.repeat()}
                    onBeforeInput={e => {
                      if (e.data?.toLowerCase().includes("e")) {
                        e.preventDefault();
                      }
                    }}
                  />
                </label>
              </FilterGroup>
              <FilterGroup title="Dates">
                <label class="field" classList={{ empty: !state.startedAt() }}>
                  <span class="icon"><StartDateIcon /></span>
                  <span class="name">Started</span>
                  <input type="date" name="startedAt" value={state.startedAt()} onChange={e => state.setStartedAt(e.target.value)} />
                </label>
                <label class="field" classList={{ empty: !state.completedAt() }}>
                  <span class="icon"><EndDateIcon /></span>
                  <span class="name">Finished</span>
                  <input type="date" name="completedAt" value={state.completedAt()} onChange={e => state.setCompletedAt(e.target.value)} />
                </label>
              </FilterGroup>
              <Show when={state.advancedScoresEnabled() && state.advancedScoring().length}>
                <FilterGroup wide title="Advanced scores">
                  <For each={state.advancedScoring()}>{(scoreFieldName, i) => (
                    <div class="field" classList={{ empty: !state.advancedScores()[scoreFieldName] }}>
                      <span class="icon"><ScoreIcon /></span>
                      <span class="name">{scoreFieldName}</span>
                      <Tooltip placements={["top", "bottom"]}>{scoreFieldName}</Tooltip>
                      <ScoreInput scoped class="score-input"
                        compact
                        aria-label={scoreFieldName}
                        value={state.advancedScores()[scoreFieldName] ?? ""}
                        id={"advanced-score-" + i()}
                        name={"advanced-scores-" + i()}
                        onChange={(score) => {
                          state.setAdvancedScores(aScore => {
                            const newScores = ({...aScore, [scoreFieldName]: score});
                            let scoresCounted = 0;
                            let total = 0;
                            Object.values(newScores).forEach(v => {
                              scoresCounted += v > 0;
                              total += v || 0;
                            });

                            asserts.assertTruthy(scoresCounted !== 0 || total === 0, "Total is 0");

                            if (Number.isNaN(total) === false && typeof total === "number" && scoresCounted > 0) {
                              state.setScore(() => {
                                switch(state.format()) {
                                  case "POINT_10":
                                    return Math.max(0, Math.min(Math.round(total / scoresCounted), 10));
                                  case "POINT_100":
                                    return Math.max(0, Math.min(Math.round(total / scoresCounted), 100));
                                  case "POINT_10_DECIMAL":
                                    return Math.max(0, Math.min(Number((total / scoresCounted).toFixed(1)), 10));
                                  case "POINT_5":
                                    return Math.max(0, Math.min(Math.round(total / scoresCounted), 5));
                                  case "POINT_3":
                                    return Math.max(0, Math.min(Math.round(total / scoresCounted), 3));
                                  default:
                                    asserts.throwAssert(`Format "${state.format()}" not found`);
                                }
                              });
                            }
                            return newScores;
                          });
                        }}
                        format={state.format()} />
                    </div>
                  )}</For>
                </FilterGroup>
              </Show>
              <FilterGroup title="Lists">
                <FilterSelect
                  localValue
                  param="lists"
                  button="Lists"
                  icon={<ListIcon />}
                  each={listOptions()}
                  value={listValues()}
                  setSearchParams={handleListsChange}
                />
              </FilterGroup>
              <FilterGroup title="Notes">
                <label class="field notes" classList={{ empty: !state.notes() }}>
                  <span class="visually-hidden">Notes</span>
                  <textarea placeholder="Notes..." name="notes" value={state.notes()} onChange={e => state.setNotes(e.target.value)} />
                </label>
              </FilterGroup>
            </div>
            {/* Save is the first submit button. Thus the Enter key in an input does a normal save, not a silent save */}
            <footer class="modal-footer">
              <button type="submit" class="save">Save</button>
              <button type="submit" class="save-silently" value="silent">
                Save silently
                <Tooltip placements={["top", "bottom"]}>Save without creating an activity post</Tooltip>
              </button>
              <Show when={mediaListEntry().mediaListEntry}>
                <button type="button" class="delete" onClick={() => warning.showModal()}>Delete</button>
              </Show>
            </footer>
          </form>
          <dialog ref={elem => warning = elem} class="delete-dialog">
            <p>Delete this media entry?</p>
            <form method="dialog">
              <button class="cancel">Cancel</button>
              <button class="confirm-delete" onClick={async () => {
                closeEditor();
                const { id, mediaId } = mediaListEntry().mediaListEntry;
                const fetcher = createAnilistFetcher(queries.anilistDeleteMediaListEntry, { id }, AbortSignal.timeout(30_000));
                const res = await fetcherToFetch(fetcher);
                if (res.status === 200) {
                  batch(() => {
                    mutates()?.deleteMedia?.();
                    storeGlobalEditedMedia(mediaId, null);
                  });
                } else {
                  addApplicationNotification({ type: "error", message: "Failed to delete media", duration: 30_000 });
                }
              }}>Delete entry</button>
            </form>
          </dialog>
        </Show>
      </dialog>
      {props.children}
    </EditMediaEntriesContext.Provider>
  );
}

function formatDateToInput(date) {
  if (!date || !date.day || !date.month || !date.year) {
    return "";
  }

  const day = String(date.day).padStart(2, "0");
  const month = String(date.month).padStart(2, "0");
  return `${date.year}-${month}-${day}`;
}

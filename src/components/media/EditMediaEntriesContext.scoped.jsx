import { Button } from "@/components/ui/Button.scoped.jsx";
import { batch, createSignal, For, Match, Show, Switch } from "solid-js";
import ScoreInput from "@/components/media/ScoreInput.scoped";
import { FavouriteToggleOld } from "@/components/FavouriteToggleOld.scoped.jsx";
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
  const [status, setStatus] = createSignal();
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

export function EditMediaEntriesProvider(props) {
  const [mediaListEntry, setMediaListEntry] = createSignal(undefined);
  const [mutates, setMutates] = createSignal(undefined);
  const [state, setState] = formState();
  let editor, warning;

  const handleSubmit = async e => {
    const formData = new FormData(e.currentTarget);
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

    asserts.assertTruthy(form.status != "none" || mediaListEntry().mediaListEntry?.score == null, "Replacing current status with default none value");

    if (!(form.status == "none" || mediaListEntry().mediaListEntry?.status == form.status)) {
      changes.status = form.status;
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
    if (form.customLists || mediaListEntry().mediaListEntry?.customLists) {
      const val = form.customLists || [];
      const list = Array.isArray(val) ? val : [val];

      if (list.length > 0 && mediaListEntry().mediaListEntry?.customLists == null) {
        changes.customLists = list;
      } else if (mediaListEntry().mediaListEntry?.customLists) {
        const hasChanges = Object.entries(mediaListEntry().mediaListEntry?.customLists).some(([key, val]) => {
          return list.includes(key) !== val;
        });

        if (hasChanges) {
          changes.customLists = list;
        }
      }
    }
    if ((form.hiddenFromStatusLists === "on") != (mediaListEntry().mediaListEntry?.hiddenFromStatusLists ?? false)) {
      changes.hiddenFromStatusLists = form.hiddenFromStatusLists === "on";
    }
    if ((form.private === "on") != (mediaListEntry().mediaListEntry?.private ?? false)) {
      changes.private = form.private === "on";
    }





    if (e.submitter.type === "submit") {
      // Send changes to anilist
      if (Object.keys(changes).length > 0) {
        changes.mediaId = mediaListEntry().id;
        for (const [key, value] of Object.entries(changes)) {
          asserts.assertTruthy(Number.isNaN(value) === false, `Key "${key}" is NaN`);
        }

        // Anilist doesn't create activity from private entries, so the entry is made public only after the update
        const silent = e.submitter.value === "silent" && form.private !== "on";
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

  return (
    <EditMediaEntriesContext.Provider value={{ openEditor }}>
      <dialog ref={elem => editor = elem} class="media-editor">
        <Show when={mediaListEntry()}>
          <form class="exit-media-editor" method="dialog">
            <Button scoped class="close">Close</Button>
          </form>
          <form method="dialog" onSubmit={handleSubmit}>
            <header class="media-editor-header">
              <Show when={mediaListEntry().bannerImage}>
                <img src={mediaListEntry().bannerImage} class="banner" alt="Banner" />
              </Show>
              <img src={mediaListEntry().coverImage?.large} class="cover" alt="Cover" />
              <h2 class="line-clamp header">{mediaListEntry().title?.userPreferred}</h2>
              <div class="container">
                <FavouriteToggleOld 
                  checked={state.isFavourite()}
                  idType={mediaListEntry().type}
                  variableId={mediaListEntry().id}
                  onChange={state.setIsFavourite}
                  mutateCache={(isFavourite, variables) => {
                    mutates()?.setIsFavourite?.(isFavourite, variables);
                  }} />
                <Button scoped class="save" type="submit">Save</Button>
                <Button scoped class="save" type="submit" value="silent">
                  Save silently
                  <Tooltip placements={["bottom", "top"]}>Save without creating an activity post</Tooltip>
                </Button>
              </div>
            </header>
            <div class="media-editor-body">
              <div class={"media-editor-input-grid " + mediaListEntry().type?.toLowerCase() || ""}>
                <div class="media-editor-input status">
                  <label htmlFor="status">Status</label>
                  <select name="status" id="status" value={state.status()} onChange={e => {
                    state.setStatus(e.target.value)
                    if (e.target.value === "CURRENT" || e.target.value === "COMPLETED") {
                      if (state.startedAt() === "") {
                        state.setStartedAt(new Date().toISOString().substring(0, 10));
                      }
                    }
                    if (e.target.value === "COMPLETED") {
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
                  }}>
                    <option value="none" disabled hidden>Select status</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CURRENT">
                      <Switch>
                        <Match when={mediaListEntry().type === "MANGA"}> Reading</Match>
                        <Match when={mediaListEntry().type === "ANIME"}> Watching</Match>
                      </Switch>
                    </option>
                    <option value="DROPPED">Dropped</option>
                    <option value="PAUSED">Paused</option>
                    <option value="PLANNING">Planning</option>
                    <option value="REPEATING">
                      <Switch>
                        <Match when={mediaListEntry().type === "MANGA"}>Rereading</Match>
                        <Match when={mediaListEntry().type === "ANIME"}>Rewatching</Match>
                      </Switch>
                    </option>
                  </select>
                </div>
                <div class="media-editor-input score">
                  <ScoreInput scoped class="score-input" value={state.score()} label="Score" onChange={state.setScore} format={state.format()} />
                </div>
                <div class="media-editor-input progress">
                  <label htmlFor="progress">
                    <Switch>
                      <Match when={mediaListEntry().type === "ANIME"}>Episode Progress</Match>
                      <Match when={mediaListEntry().type === "MANGA"}>Chapter Progress</Match>
                    </Switch>
                  </label>
                  <input 
                    type="number" 
                    inputMode="numeric" 
                    id="progress" 
                    name="progress" 
                    min="0" 
                    max={state.maxProgress()}
                    value={state.progress()} 
                    onChange={e => state.setProgress(Math.max(0, Math.min(+e.target.value, state.maxProgress() ?? Infinity)))} 
                    onBlur={e => e.target.value = state.progress()} 
                    onBeforeInput={e => {
                      if (e.data?.toLowerCase().includes("e")) {
                        e.preventDefault();
                      }
                    }}
                  />
                </div>
                <Show when={mediaListEntry().type === "MANGA"}>
                  <div class="media-editor-input volume-progress">
                    <label htmlFor="progress-volumes">Volume Progress</label>
                    <input 
                      type="number" 
                      inputMode="numeric" 
                      id="progress-volumes" 
                      name="progressVolumes" 
                      min="0" 
                      max={mediaListEntry().volumes}
                      value={state.volumeProgress()} 
                      onChange={e => state.setvolumeProgress(Math.max(0, Math.min(+e.target.value, mediaListEntry().volumes ?? Infinity)))} 
                      onBlur={e => e.target.value = state.volumeProgress()} 
                      onBeforeInput={e => {
                        if (e.data?.toLowerCase().includes("e")) {
                          e.preventDefault();
                        }
                      }}
                    />
                  </div>
                </Show>
                <div class="media-editor-input start-date">
                  <label htmlFor="start-date">Start date</label>
                  <input type="date" id="start-date" name="startedAt" value={state.startedAt()} onChange={e => state.setStartedAt(e.target.value)}/>
                </div>
                <div class="media-editor-input finish-date">
                  <label htmlFor="end-date">Finish date</label>
                  <input type="date" id="end-date" name="completedAt" value={state.completedAt()} onChange={e => state.setCompletedAt(e.target.value)}/>
                </div>
                <div class="media-editor-input repeat">
                  <label htmlFor="repeat">
                    <Switch>
                      <Match when={mediaListEntry().type === "ANIME"}>Total Rewatches</Match>
                      <Match when={mediaListEntry().type === "MANGA"}>Total Rereads</Match>
                    </Switch>
                  </label>
                  <input 
                    type="number" 
                    inputMode="numeric" 
                    id="repeat" 
                    name="repeat" 
                    min="0" 
                    value={state.repeat()} 
                    onChange={e => state.setRepeat(Math.max(0, Math.min(+e.target.value, Number.MAX_SAFE_INTEGER)))} 
                    onBlur={e => e.target.value = state.repeat()} 
                    onBeforeInput={e => {
                      if (e.data?.toLowerCase().includes("e")) {
                        e.preventDefault();
                      }
                    }}
                  />
                </div>
                <div class="media-editor-input notes">
                  <label htmlFor="notes">Notes</label>
                  <textarea type="text" id="notes" placeholder="Notes..." name="notes" value={state.notes()} onChange={e => state.setNotes(e.target.value)} />
                </div>
                <Show when={state.advancedScoresEnabled() && state.advancedScoring().length}>
                  <p class="advanced-scoring-header">Advanced scoring</p>
                  <For each={state.advancedScoring()}>{(scoreFieldName, i) => ( 
                    <div class="media-editor-input advanced-score">
                      <ScoreInput scoped class="score-input"
                        value={state.advancedScores()[scoreFieldName] ?? ""} 
                        id={"advanced-score-" + i()} 
                        name={"advanced-scores-" + i()}
                        label={scoreFieldName} 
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
                </Show>
              </div>
              <aside class="list-options">
                <h3>List settings</h3>
                <Show when={state.customLists()?.length}>
                  <h4>Custom lists</h4>
                  <ul>
                    <For each={state.customLists()}>{(listName, i) => ( 
                      <li>
                        <input 
                          type="checkbox" 
                          name="customLists" 
                          id={"custom-list-" + i()} 
                          value={listName} 
                          checked={state.mediaCustomLists()?.[listName]}
                          onChange={e => state.setMediaCustomLists(lists => ({...lists, [listName]: e.target.checked }))}
                        />
                        <label htmlFor={"custom-list-" + i()}> {listName}</label>
                      </li>
                    )}</For>
                  </ul>
                  <hr />
                </Show>
                <div>
                  <input type="checkbox" name="hiddenFromStatusLists" id="hide-from-status" checked={state.hideFromStatus()} onChange={e => state.setHideFromStatus(e.target.checked)} />
                  <label htmlFor="hide-from-status"> Hide from status lists</label>
                </div>
                <div>
                  <input type="checkbox" name="private" id="private" checked={state.mediaPrivate()} onChange={e => state.setMediaPrivate(e.target.checked)} />
                  <label htmlFor="private"> Private</label>
                </div>
                <Show when={mediaListEntry().mediaListEntry}>
                  <Button scoped class="delete" type="button" onClick={() => warning.showModal()}>Delete entry</Button>
                </Show>
              </aside>
            </div>
          </form>
          <dialog ref={elem => warning = elem} class="media-editor-warning-dialog" >
            <p>Delete this media entry?</p>
            <form method="dialog">
              <Button onClick={async () => {
                editor.close();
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
              }}>Delete entry</Button>
              <Button>Cancel</Button>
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

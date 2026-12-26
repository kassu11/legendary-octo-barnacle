import { A } from "@solidjs/router";
import { queries } from "@/api/api.js";
import { asserts, urlUtils } from "@/utils/utils.js";
import { CalendarIcon, CheckIcon, EditIcon, PlayIcon, RepeatIcon, StarIcon } from "@/assets/icons.jsx";
import { useEditMediaEntries } from "@/state/providers.js";
import { QuickActionButton } from "@/components/Buttons.scoped.jsx";
import "./Cards.scoped.css";
import { Match, Show, Switch } from "solid-js";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";
import { mediaWithMalId, token2 } from "@/state/globalState.js";
import { createHover } from "@/hooks/createHover.jsx";

function JikanMediaCardListBody(props) {
  asserts.assertTruthy(props.media, "Missing media");
  const hover = createHover({ keepOpenOnClick: true });

  return (
    <li class="cp-media-card" classList={{ "show-quick-actions": hover.isActionsOpen() }} ref={hover.triggerRef}>
      <A scoped class="link" href={urlUtils.jikanMediaUrl(props.type, props.media)}>
        <div class="wrapper">
          <img class="cover" src={props.media.images.webp.large_image_url} alt="Cover." />
          <Show when={props.media.score}>
            <div class="score">
              <StarIcon scoped /> {(props.media.score)}
            </div>
          </Show>
          {props.children}
        </div>
        <p class="line-clamp">
          <Show when={props.media.titles} fallback={props.media.title}>
            <Switch>
              <Match when={props.media.titles.English}>{props.media.titles.English}</Match>
              <Match when={props.media.titles.Default}>{props.media.titles.Default}</Match>
            </Switch>
          </Show>
        </p>
      </A>
    </li>
  )
}

export function JikanMediaCard(props) {
  asserts.assertTruthy(props.media, "Missing media");
  asserts.assertTypeString(props.type);

  return (
    <JikanMediaCardListBody {...props}>
      <Show when={mediaWithMalId[props.media.mal_id]}>
        <QuickActionItemList media={mediaWithMalId[props.media.mal_id]} />
      </Show>
    </JikanMediaCardListBody>
  );
}

function QuickActionItemList(props) {
  const { openEditor } = useEditMediaEntries();

  asserts.assertTruthy(props.media, "Missing media");

  const handleClick = status => async e => {
    e.preventDefault();

    const variables = { mediaId: props.media.id, status };
    const listEntry = props.media.mediaListEntry;
    const startedAtMissing = listEntry?.startedAt ? !listEntry.startedAt.year : !listEntry?.status || !listEntry?.progress;
    if (status === "COMPLETED" && startedAtMissing) {
      const today = new Date();
      variables.startedAt = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
    }

    const fetcher = createAnilistFetcher(queries.anilistMutateMedia, variables, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res.status === 200) {
      // const json = await res.json();
      // console.log("JSON", json)
      // props.activity.likeCount = json.data.ToggleLike.likeCount;
    } else {
      addApplicationNotification({ type: "error", message: "Failed to update media status", duration: 30_000 });
    }
  };

  return (
    <Show when={token2()}>
      <ul class="cp-media-card-quick-action-items">
        <li>
          <QuickActionButton label="Edit media" onClick={e => {
            e.preventDefault();
            openEditor(props.media);
          }}>
            <EditIcon scoped />
          </QuickActionButton>
        </li>
        <li>
          <QuickActionButton label="Set to planning" onClick={handleClick("PLANNING")}>
            <CalendarIcon scoped />
          </QuickActionButton>
        </li>
        <li>
          <QuickActionButton label={"Set to " + (props.media.type === "ANIME" ? "watching" : "reading")} onClick={handleClick("CURRENT")}>
            <PlayIcon scoped />
          </QuickActionButton>
        </li>
        <li>
          <QuickActionButton label="Set to completed" onClick={handleClick("COMPLETED")}>
            <CheckIcon scoped />
          </QuickActionButton>
        </li>
        <li>
          <QuickActionButton label={"Set to " + (props.media.type === "ANIME" ? "rewatching" : "rereading")} onClick={handleClick("REPEATING")}>
            <RepeatIcon scoped />
          </QuickActionButton>
        </li>
      </ul>
    </Show>
  );
}

export function MalCharacterCard(props) {
  asserts.assertTruthy(props.character, "character");
  asserts.assertTypeString(props.role, "role is not type of string");

  return (
    <li class="cp-character-card">
      <CharacterSection
        href={urlUtils.jikanCharacterUrl(props.character)}
        src={props.character.images.webp.image_url}
        name={props.character.name}
        extra={props.role}
        alt="Character."
      />
      <Show when={props.voiceActor}>
        <CharacterSection
          href={urlUtils.jikanStaffUrl(props.voiceActor.person)}
          src={props.voiceActor.person.images.jpg.image_url}
          name={props.voiceActor.person.name}
          extra={props.voiceActor.language}
          alt="Voice actor."
          rtl
        />
      </Show>
    </li>
  );
}

export function MalStaffCard(props) {
  asserts.assertTruthy(props.staff, "staff");
  asserts.assertTruthy(props.positions, "positions");

  return (
    <li class="cp-character-card">
      <CharacterSection
        href={urlUtils.jikanStaffUrl(props.staff)}
        src={props.staff.images.jpg.image_url}
        name={props.staff.name}
        extra={props.positions.join(", ")}
        alt="Staff."
      />
    </li>
  );
}

export function MalStaffMediaCard(props) {
  asserts.assertTruthy(props.media, "Missing media");
  asserts.assertTypeString(props.type);
  asserts.assertTypeString(props.position, "position is not type of string");

  return (
    <li class="cp-character-card">
      <CharacterSection
        href={urlUtils.jikanMediaUrl(props.type, props.media)}
        src={props.media.images.webp.image_url}
        name={props.media.title}
        extra={props.position}
        alt="Cover."
      />
    </li>
  );
}

export function MalVoiceRoleCard(props) {
  asserts.assertTruthy(props.character, "character");
  asserts.assertTruthy(props.anime, "anime");
  asserts.assertTypeString(props.role, "role is not type of string");

  return (
    <li class="cp-character-card">
      <CharacterSection
        href={urlUtils.jikanCharacterUrl(props.character)}
        src={props.character.images.webp.image_url}
        name={props.character.name}
        extra={props.role}
        alt="Character."
      />
      <CharacterSection
        href={urlUtils.jikanMediaUrl("anime", props.anime)}
        src={props.anime.images.webp.image_url}
        name={props.anime.title}
        alt="Cover."
        rtl
      />
    </li>
  );
}

function CharacterSection(props) {
  asserts.assertTypeString(props.alt);

  return (
    <A scoped class="character-section" classList={{ rtl: props.rtl }} href={props.href}>
      <img loading="lazy" src={props.src} alt={props.alt} />
      <div class="details">
        <span>{props.name}</span>
        <span>{props.extra}</span>
      </div>
    </A>
  )
}

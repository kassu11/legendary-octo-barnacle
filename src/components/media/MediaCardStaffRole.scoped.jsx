import { A } from "@solidjs/router";
import { For, Match, Show, Switch } from "solid-js";
import "./MediaCardStaffRole.scoped.css";
import { capitalize, formatTitleToUrl } from "@/utils/formatUtils.js";
import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped";
import { setMediaPageAnilistData, setMediaPageMalPreload } from "@/state/globalState";
import { urlUtils } from "@/utils/utils";
import { malMediaUrl } from "@/utils/malUtils";

/**
 * Voiced characters and staff roles of a staff member at the bottom of a media card
 * @param {Object} props
 * @param {{ characters: { character: Object, characterRole: string }[], staffRoles: string[] }} props.role Roles of the staff member in the media
 * @param {Object} props.media Anilist media of the card
 * @param {boolean} [props.malLinks] Links go to the MyAnimeList pages, the character ids are MyAnimeList ids
 */
export function MediaCardStaffRole(props) {
  const characterHref = character => (props.malLinks ? "/mal/character/" : "/ani/character/") + character.id + "/" + formatTitleToUrl(character.name.userPreferred);
  const mediaHref = () => props.malLinks ? malMediaUrl(props.media) : urlUtils.anilistMediaUrl(props.media);
  const handleMediaClick = () => {
    if (props.malLinks) setMediaPageMalPreload(props.media);
    else setMediaPageAnilistData({ data: { data: { Media: props.media } } });
  };

  return (
    <Show when={props.role.characters.length || props.role.staffRoles.length}>
      <div class="media-card-staff-role">
        <Switch>
          <Match when={props.role.characters.length === 1 && props.role.characters[0]}>{voiced => (
            <A scoped class="character" href={characterHref(voiced().character)}>
              <img src={voiced().character.image.large} alt="" />
              <PersonHoverCard name={voiced().character.name.userPreferred} image={voiced().character.image.large} note={voiced().characterRole && capitalize(voiced().characterRole) + " character"} media={props.media} />
              <span class="text">
                <span class="name line-clamp">{voiced().character.name.userPreferred}</span>
                <Show when={voiced().characterRole}>
                  <span class="note">{capitalize(voiced().characterRole)}</span>
                </Show>
              </span>
            </A>
          )}</Match>
          <Match when={props.role.characters.length > 1}>
            <GridReelAutoFill scoped class="characters">
              <For each={props.role.characters}>{({ character, characterRole }) => (
                <A scoped class="character" href={characterHref(character)} aria-label={character.name.userPreferred}>
                  <img src={character.image.large} alt="" />
                  <PersonHoverCard name={character.name.userPreferred} image={character.image.large} note={characterRole && capitalize(characterRole) + " character"} media={props.media} />
                </A>
              )}</For>
            </GridReelAutoFill>
          </Match>
        </Switch>
        <Show when={props.role.staffRoles.length}>
          {/* The tooltip needs the pointer, so the text can't let clicks through to the card. It links to the same page instead */}
          <A scoped class="roles line-clamp" href={mediaHref()} tabindex="-1" onClick={handleMediaClick}>
            {props.role.staffRoles.join(", ")}
            <Tooltip>{props.role.staffRoles.join(", ")}</Tooltip>
          </A>
        </Show>
      </div>
    </Show>
  );
}

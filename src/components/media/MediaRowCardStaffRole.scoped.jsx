import { A } from "@solidjs/router";
import { For, Show } from "solid-js";
import "./MediaRowCardStaffRole.scoped.css";
import { capitalize, formatTitleToUrl } from "@/utils/formatUtils.js";
import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";

/**
 * Voiced characters and staff roles of a staff member under the genres of a media row card
 * @param {Object} props
 * @param {{ characters: { character: Object, characterRole: string }[], staffRoles: string[] }} props.role Roles of the staff member in the media
 * @param {Object} props.media Anilist media of the card
 * @param {boolean} [props.malLinks] Links go to the MyAnimeList pages, the character ids are MyAnimeList ids
 */
export function MediaRowCardStaffRole(props) {
  const characterHref = character => (props.malLinks ? "/mal/character/" : "/ani/character/") + character.id + "/" + formatTitleToUrl(character.name.userPreferred);

  return (
    <Show when={props.role.characters.length || props.role.staffRoles.length}>
      <div class="media-row-card-staff-role">
        <Show when={props.role.characters.length}>
          <ul class="characters">
            <For each={props.role.characters}>{({ character, characterRole }) => (
              <li>
                <A scoped class="character" href={characterHref(character)}>
                  <img src={character.image.large} alt="" />
                  <PersonHoverCard name={character.name.userPreferred} image={character.image.large} note={characterRole && capitalize(characterRole) + " character"} media={props.media} />
                  <span class="text">
                    <span class="name">{character.name.userPreferred}</span>
                    <Show when={characterRole}>
                      <span class="note">{capitalize(characterRole)}</span>
                    </Show>
                  </span>
                </A>
              </li>
            )}</For>
          </ul>
        </Show>
        <Show when={props.role.staffRoles.length}>
          <p class="roles">{props.role.staffRoles.join(", ")}</p>
        </Show>
      </div>
    </Show>
  );
}

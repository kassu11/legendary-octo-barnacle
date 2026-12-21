import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";

/**
 * Hover card of a staff member for the parent element, with the most popular media the person worked on
 * @param {Object} props
 * @param {Object} props.staff Anilist staff with the most popular staff media and character media edges
 */
export function StaffHoverCard(props) {
  const edge = () => {
    const staffEdge = props.staff.staffMedia.edges[0];
    const characterEdge = props.staff.characterMedia.edges[0];
    if (!staffEdge || !characterEdge) return staffEdge || characterEdge;
    return staffEdge.node.popularity > characterEdge.node.popularity ? staffEdge : characterEdge;
  };
  const characterName = () => edge()?.characters?.[0]?.name.userPreferred;

  return (
    <PersonHoverCard
      mediaCover
      name={props.staff.name.userPreferred}
      image={props.staff.image.large}
      favourites={props.staff.favourites}
      kind={props.staff.primaryOccupations?.join(", ")}
      media={edge()?.node}
      mediaLabel="Most known for"
      note={characterName() ? "Voice of " + characterName() : edge()?.staffRole}
    />
  );
}

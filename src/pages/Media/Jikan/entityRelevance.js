const CHARACTER_ROLE_ORDER = { Main: 0, Supporting: 1 };
const STAFF_ROLE_ORDER = ["Original Creator", "Story & Art", "Story", "Art", "Director", "Series Composition", "Original Character Design", "Character Design", "Music", "Art Director", "Sound Director", "Chief Animation Director", "Script"];

// MyAnimeList lists the characters by name, so the most liked ones of each role come first here
export const compareCharacterRelevance = (a, b) =>
  (CHARACTER_ROLE_ORDER[a.role] ?? 2) - (CHARACTER_ROLE_ORDER[b.role] ?? 2) || (b.favorites || 0) - (a.favorites || 0);

const staffRank = staff => {
  let rank = STAFF_ROLE_ORDER.length;
  for (const position of staff.positions) {
    const index = STAFF_ROLE_ORDER.indexOf(position);
    if (index !== -1) rank = Math.min(rank, index);
  }
  return rank;
};

// MyAnimeList lists the producers first, so the main creators are moved before them
export const compareStaffRelevance = (a, b) => staffRank(a) - staffRank(b);

/**
 * Manga have no staff endpoint. The media has the roles of its authors, and the people search has their images
 * @param {{ mal_id: number, name: string, role: string }[]} authors
 * @param {Object[]} people
 */
export const mangaStaff = (authors, people) => authors?.map(author => ({
  person: people.find(person => person.mal_id === author.mal_id) ?? author,
  positions: author.role.split(", "),
})) || [];

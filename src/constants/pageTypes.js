// Tabs and types of the pages. They use the { id, description } shape of the FilterSelect rows, so the settings page can show them as options

export const MEDIA_TYPES = [
  { id: "anime", description: "Anime" },
  { id: "manga", description: "Manga" },
];

export const FAVOURITE_TYPES = [
  { id: "anime", description: "Anime", title: "Favourite anime" },
  { id: "manga", description: "Manga", title: "Favourite manga" },
  { id: "characters", description: "Characters", title: "Favourite characters" },
  { id: "staff", description: "Staff", title: "Favourite staff" },
  { id: "studios", description: "Studios", title: "Favourite studios" },
];

export const SOCIAL_TYPES = [
  { id: "following", description: "Following" },
  { id: "followers", description: "Followers" },
];

// Manga stats don't have the anime only pages. The filterable pages are calculated from the media list, the others are calculated by Anilist
export const STATS_PAGES = [
  { id: "overview", description: "Overview", filterable: true },
  { id: "genres", description: "Genres", filterable: true },
  { id: "tags", description: "Tags", filterable: true },
  { id: "staff", description: "Staff" },
  { id: "voice-actors", description: "Voice Actors", animeOnly: true },
  { id: "studios", description: "Studios", animeOnly: true, filterable: true },
];

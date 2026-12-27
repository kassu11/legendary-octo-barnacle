export const ANIME_FORMAT_OPTIONS = [
  { description: "Movie",         id: "MOVIE"    },
  { description: "Music",         id: "MUSIC"    },
  { description: "ONA",           id: "ONA"      },
  { description: "OVA",           id: "OVA"      },
  { description: "Special",       id: "SPECIAL"  },
  { description: "TV",            id: "TV"       },
  { description: "TV Short",      id: "TV_SHORT" },
];

export const MANGA_FORMAT_OPTIONS = [
  { description: "Light Novel",   id: "NOVEL"    },
  { description: "Manga",         id: "MANGA"    },
  { description: "One-shot",      id: "ONE_SHOT" },
];

export const COUNTRY_OPTIONS = [
  { description: "China",         id: "CN" },
  { description: "Japan",         id: "JP" },
  { description: "South Korea",   id: "KR" },
  { description: "Taiwan",        id: "TW" },
];

export const USER_STATUS_OPTIONS = {
  anime: [
    { description: "Completed",   id: "COMPLETED" },
    { description: "Watching",    id: "CURRENT"   },
    { description: "Dropped",     id: "DROPPED"   },
    { description: "Paused",      id: "PAUSED"    },
    { description: "Planning",    id: "PLANNING"  },
    { description: "Rewatching",  id: "REPEATING" },
  ],
  manga: [
    { description: "Completed",   id: "COMPLETED" },
    { description: "Reading",     id: "CURRENT"   },
    { description: "Dropped",     id: "DROPPED"   },
    { description: "Paused",      id: "PAUSED"    },
    { description: "Planning",    id: "PLANNING"  },
    { description: "Rereading",   id: "REPEATING" },
  ],
};

export const RELEASE_YEAR_OPTIONS = [];
for (let year = new Date().getFullYear() + 2; year >= 1930; year--) RELEASE_YEAR_OPTIONS.push({ description: String(year), id: String(year) });

export const MANGA_UNIT_OPTIONS = [
  { description: "Chapters",      id: "chaptersRead" },
  { description: "Volumes",       id: "volumesRead"  },
];

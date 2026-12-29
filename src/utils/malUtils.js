import { formatTitleToUrl } from "./formatUtils";

const FORMATS = {
  "TV": "TV",
  "TV Special": "TV_SPECIAL",
  "Movie": "MOVIE",
  "Special": "SPECIAL",
  "OVA": "OVA",
  "ONA": "ONA",
  "Music": "MUSIC",
  "CM": "CM",
  "PV": "PV",
  "Manga": "MANGA",
  "Manhwa": "MANHWA",
  "Manhua": "MANHUA",
  "Light Novel": "NOVEL",
  "One-shot": "ONE_SHOT",
  "Doujinshi": "DOUJIN",
};

const STATUSES = {
  "Finished Airing": "FINISHED",
  "Finished": "FINISHED",
  "Currently Airing": "RELEASING",
  "Publishing": "RELEASING",
  "Not yet aired": "NOT_YET_RELEASED",
  "Not yet published": "NOT_YET_RELEASED",
  "On Hiatus": "HIATUS",
  "Discontinued": "CANCELLED",
};

const RELATION_TYPES = {
  "Parent Story": "PARENT",
  "Full Story": "PARENT",
  "Alternative Version": "ALTERNATIVE",
  "Alternative Setting": "ALTERNATIVE",
};

export const malRelationType = relation => RELATION_TYPES[relation] ?? relation.toUpperCase().replace(/[\s-]+/g, "_");

export const malMediaKey = (type, malId) => type + "-" + malId;

export const malTitle = (media, titleLanguage) => {
  if (titleLanguage?.startsWith("ENGLISH")) return media.title_english || media.title;
  if (titleLanguage?.startsWith("NATIVE")) return media.title_japanese || media.title;
  return media.title;
};

// MyAnimeList names are "Last, First"
export const malPersonName = name => name.split(", ").reverse().join(" ");

export const malMediaUrl = media => "/mal/" + media.type.toLowerCase() + "/" + media.idMal + "/" + formatTitleToUrl(media.title.userPreferred);
export const malCharacterUrl = character => "/mal/character/" + character.mal_id + "/" + formatTitleToUrl(malPersonName(character.name));
export const malStaffUrl = person => "/mal/staff/" + person.mal_id + "/" + formatTitleToUrl(malPersonName(person.name));
export const malStudioUrl = studio => "/mal/studio/" + studio.mal_id + "/" + formatTitleToUrl(studio.name);

export const isMalAdult = media => !!media.rating?.startsWith("Rx") || [...media.genres || [], ...media.explicit_genres || []].some(genre => genre.name === "Hentai");

// Durations are texts like "1 hr 52 min" and "24 min per ep"
const durationMinutes = duration => {
  const hours = Number(duration?.match(/(\d+) hr/)?.[1] || 0);
  const minutes = Number(duration?.match(/(\d+) min/)?.[1] || 0);
  return hours * 60 + minutes || undefined;
};

const spoilers = /\[spoiler[^\]]*\]\s*([\s\S]*?)\s*\[\/spoiler\]/gi;
export const malDescription = text => text?.replace(spoilers, "~!$1!~");

/**
 * MyAnimeList media in the shape of AniList media, so the shared media cards can show it
 * @param {Object} media Media from the Tenrai API. Only mal_id and title are required
 * @param {"anime"|"manga"} type
 * @param {string} [titleLanguage] AniList title language of the viewer
 * @returns {Object} The original media is in the mal field
 */
export const malMediaToAnilist = (media, type, titleLanguage) => {
  const dates = (media.aired || media.published)?.prop;
  return {
    mal: media,
    idMal: media.mal_id,
    type: type.toUpperCase(),
    title: { userPreferred: malTitle(media, titleLanguage) },
    coverImage: {
      large: media.images?.webp?.image_url,
      extraLarge: media.images?.webp?.large_image_url,
    },
    format: FORMATS[media.type] ?? media.type,
    status: STATUSES[media.status],
    averageScore: media.score ? Math.round(media.score * 100) / 10 : undefined,
    popularity: media.members,
    favourites: media.favorites,
    episodes: media.episodes,
    chapters: media.chapters,
    volumes: media.volumes,
    duration: durationMinutes(media.duration),
    season: media.season?.toUpperCase(),
    seasonYear: media.year,
    startDate: dates?.from,
    endDate: dates?.to,
    genres: media.genres?.map(genre => genre.name),
    studios: media.studios && { edges: media.studios.map(studio => ({ isMain: true, node: { id: studio.mal_id, name: studio.name } })) },
    isAdult: isMalAdult(media),
  };
};

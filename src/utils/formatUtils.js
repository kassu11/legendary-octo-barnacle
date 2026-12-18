import * as asserts from "./asserts.js";

export const plural = num => num !== 1 ? "s" : "";

export const capitalize = text => {
  if (!text?.length) return "";
  return text[0].toUpperCase() + text.substring(1).toLowerCase();
}


export const languageFromCountry = country => {
  if (!country?.length) {
    return "";
  }

  switch(country) {
    case "CN":
      return "Chinese";
    case "TW":
      return "Taiwanese";
    case "KR":
      return "Korean";
    default:
      return "Japanese";
  }
}

export const countryNameFromCountryCode = country => {
  if (!country?.length) {
    return "";
  }

  switch(country) {
    case "CN":
      return "China";
    case "TW":
      return "Taiwan";
    case "KR":
      return "South Korea";
    default:
      return "Japan";
  }
}

export const formatMediaSource = source => {
  if (!source?.length) {
    return "";
  }

  switch(source) {
    case "ANIME":
    case "COMIC":
    case "DOUJINSHI":
    case "GAME":
    case "MANGA":
    case "NOVEL":
    case "ORIGINAL":
    case "OTHER":
      return capitalize(source);
    case "LIGHT_NOVEL":
    case "LIVE_ACTION":
    case "MULTIMEDIA_PROJECT":
    case "PICTURE_BOOK":
    case "VISUAL_NOVEL":
    case "VIDEO_GAME":
    case "WEB_NOVEL":
      return capitalize(source.replace("_", " "))
    default:
      console.error("Unknown media format");
      return source;
  }
}

export const formatMediaFormat = text => {
  if (!text?.length) {
    return "";
  }

  switch(text) {
    case "CM":
    case "ONA":
    case "OVA":
    case "PV":
    case "TV":
      return text;
    case "DOUJIN":
    case "MANGA":
    case "MANHUA":
    case "MANHWA":
    case "MOVIE":
    case "MUSIC":
    case "ONE-SHOT":
    case "SPECIAL":
      return capitalize(text);
    case "LIGHTNOVEL":
    case "NOVEL":
      return "Light Novel";
    case "ONE_SHOT":
      return "One-shot"
    case "TV_SHORT":
      return "TV short";
    case "TV_SPECIAL":
      return "TV special";
    default:
      return text;
  }
}

export function formatUsersMediaStatus(status, type) {
  switch(status) {
    case "COMPLETED":
    case "DROPPED":
    case "PAUSED":
    case "PLANNING":
      return capitalize(status);
    case "CURRENT":
      return type === "anime" ? "Watching" : "Reading";
    case "REPEATING":
      return type === "anime" ? "Rewatching" : "Rereading";
    default:
      console.error("Unknown status");
      return status;
  }
}

export const formatMediaStatus = status => {
  if (!status?.length) {
    return "";
  }

  switch(status) {
    case "CANCELLED": 
    case "FINISHED": 
    case "HIATUS": 
    case "NOT_YET_RELEASED": 
    case "RELEASING": 
      return capitalize(status.replaceAll("_", " "))
    default:
      console.error("Unknown media format");
      return status;
  }
}

export const formatRelationType = relationType => {
  switch (relationType) {
    case "SPIN_OFF": return "Spin-off";
    case "SIDE_STORY": return "Side story";
    default: return capitalize(relationType?.replaceAll("_", " "));
  }
}

export const numberCommas = num => {
  if (num == undefined) return;
  return Intl.NumberFormat("ja-JP").format(num)
}

export const compactNumber = num => {
  if (num == undefined) return;
  asserts.assertTruthy(typeof num === "number", "Number is not typeof number");

  return Intl.NumberFormat('en-US', {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(num);
}

export const formatTitleToUrl = (title) => {
  asserts.assertTruthy(title != null, "No title given");
  return encodeURI(title.toLowerCase().replace(/[#%?]+/g, "").replace(/[/\\\-\u2010-\u2015_{}[\]]+/g, " ").trim().replace(/ +/g, "-"));
}

export const mediaUrl = (media) => {
  asserts.assertTruthy(media.type, "type is missing");
  asserts.assertTruthy("id" in media, "id is missing");

  return "/ani/" + media.type.toLowerCase() + "/" + media.id + "/" + formatTitleToUrl(media.title.userPreferred);
}

export const formatAnilistDate = (dateObject) => {
  if (!dateObject) return "";

  if (!dateObject.year && !dateObject.month && !dateObject.day) {
    return "";
  }

  if (dateObject.year && !dateObject.month && !dateObject.day) {
    return dateObject.year.toString();
  }

  const options = {};
  if(dateObject.year) { options["year"] = "numeric"; };
  if(dateObject.month) { options["month"] = "short"; };
  if(dateObject.day) { options["day"] = "numeric"; };

  const event = new Date(dateObject.year || 1970, dateObject.month - 1 || 0, dateObject.day || 1);

  return event.toLocaleDateString("us-US", options);
}

// Time between two Anilist dates, both dates need a year, month and day to be accurate
export const formatAnilistDateDelta = (startDate, endDate) => {
  if (!startDate?.year || !startDate.month || !startDate.day) return "";
  if (!endDate?.year || !endDate.month || !endDate.day) return "";

  const start = Date.UTC(startDate.year, startDate.month - 1, startDate.day);
  const end = Date.UTC(endDate.year, endDate.month - 1, endDate.day);
  const days = Math.round((end - start) / 86_400_000);

  if (days < 0) return "";
  if (days === 0) return "Same day";
  if (days < 31) return `${days} day${plural(days)}`;

  let months = (endDate.year - startDate.year) * 12 + endDate.month - startDate.month;
  if (endDate.day < startDate.day) months--;

  const years = Math.floor(months / 12);
  months %= 12;

  if (years === 0) return `${months} month${plural(months)}`;
  if (months === 0) return `${years} year${plural(years)}`;
  return `${years} year${plural(years)} ${months} month${plural(months)}`;
}

export const formatTimeToDate = (time) => {
  const date = new Date(time);
  const options = { "year" : "numeric", "month" : "short", "day" : "numeric" };
  return date.toLocaleDateString("us-US", options);
}

export const formatMediaDuration = minutes => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min${plural(rest)}`;
  if (!rest) return `${hours} hour${plural(hours)}`;
  return `${hours} hour${plural(hours)} ${rest} min${plural(rest)}`;
}

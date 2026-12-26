const siteUrl = `(?:https://kassu11\\.github\\.io|http://localhost:\\d+)${__BASE__}(?:/branches/[\\w-]+)?`;
// Punctuation after the url isn't a part of it
const urlPart = "(?:[\\w%-]|\\([\\w%-]+\\)|[!'.,:;&=+$@](?=[\\w%-]))*";
const pageUrls = new RegExp(`${siteUrl}/(?:(?:ani/)?(?<type>anime|manga)|ani/(?<entity>character|staff|studio)|(?<page>user|activity))/(?<id>[\\w-]+)(?:/(?<name>${urlPart}))?(?:/${urlPart})*(?:[?#](?=[\\w%])${urlPart})*`, "g");

/**
 * Converts a written text to the form that is sent to AniList. Links to the pages of this site are changed to AniList links,
 * and emojis are escaped, because AniList cuts the text at the first one that isn't.
 *
 * @param {string} text
 * @returns {string}
 */
export function toAnilistText(text) {
  return text
    .replace(pageUrls, (...args) => {
      const { type, entity, page, id, name } = args.at(-1);
      const slug = page ? "" : name?.replace(/%[\dA-F]{2}|[^\w-]/gi, "");
      return `https://anilist.co/${type ?? entity ?? page}/${id}${slug ? "/" + slug : ""}`;
    })
    .replace(/[\u{10000}-\u{10FFFF}]/gu, character => `&#${character.codePointAt(0)};`);
}

import { objectToSearchParams } from "@/utils/objectUtils";
import { arrayUtils } from "@/utils/utils";

// Normal Grapql querys, no need to do anything fancy
export { default as anilistMediaById } from "./queries/anilistMediaById.graphql";
export { default as anilistGetActivityLikes } from "./queries/anilistGetActivityLikes.graphql";
export { default as anilistUserSearch } from "./queries/anilistUserSearch.graphql";
export { default as anilistRecommendationsById } from "./queries/anilistRecommendationsById.graphql";
export { default as anilistRateRecommendations } from "./queries/anilistRateRecommendations.graphql";
export { default as anilistActivityRepliedById } from "./queries/anilistActivityRepliedById.graphql";
export { default as anilistActivityById } from "./queries/anilistActivityById.graphql";
export { default as anilistUserNotifications } from "./queries/anilistUserNotifications.graphql";
export { default as anilistGetUserAnimeVoiceActors } from "./queries/anilistGetUserAnimeVoiceActors.graphql";
export { default as anilistGetUserMangaStaff } from "./queries/anilistGetUserMangaStaff.graphql";
export { default as anilistGetUserAnimeStaff } from "./queries/anilistGetUserAnimeStaff.graphql";
export { default as anilistToggleFollow } from "./queries/anilistToggleFollow.graphql";
export { default as anilistGetUserFollowers } from "./queries/anilistGetUserFollowers.graphql";
export { default as anilistGetUserFollowing } from "./queries/anilistGetUserFollowing.graphql";
export { default as anilistGetFriendMediaScore } from "./queries/anilistGetFriendMediaScore.graphql";
export { default as anilistUserMutateFavourites } from "./queries/anilistUserMutateFavourites.graphql";
export { default as anilistAllUserMediaIds } from "./queries/anilistAllUserMediaIds.graphql";
export { default as anilistUserFavouriteById } from "./queries/anilistUserFavouriteById.graphql";
export { default as anilistUserMediaList } from "./queries/anilistUserMediaList.graphql";
export { default as anilistCharacters } from "./queries/anilistCharacters.graphql";
export { default as anilistStaff } from "./queries/anilistStaff.graphql";
export { default as anilistDeleteMediaListEntry } from "./queries/anilistDeleteMediaListEntry.graphql";
export { default as anilistDeleteActivity } from "./queries/anilistDeleteActivity.graphql";
export { default as anilistSaveTextActivity } from "./queries/anilistSaveTextActivity.graphql";
export { default as anilistSaveActivityReply } from "./queries/anilistSaveActivityReply.graphql";
export { default as anilistMutateToggleFavourite } from "./queries/anilistMutateToggleFavourite.graphql";
export { default as anilistMutateToggleLike } from "./queries/anilistMutateToggleLike.graphql";
export { default as anilistActivity } from "./queries/anilistActivity.graphql";
export { default as anilistCurrentWachingMedia2 } from "./queries/anilistCurrentWachingMedia2.graphql";
export { default as anilistUserMediaRelations } from "./queries/anilistUserMediaRelations.graphql";
export { default as anilistMutateMedia } from "./queries/anilistMutateMedia.graphql";
export { default as anilistStaffById } from "./queries/anilistStaffById.graphql";
export { default as anilistCharacterById } from "./queries/anilistCharacterById.graphql";
export { default as anilistBrowseMedia } from "./queries/anilistBrowseMedia.graphql";
export { default as anilistBrowseManga } from "./queries/anilistBrowseManga.graphql";
export { default as anilistBrowseAnime } from "./queries/anilistBrowseAnime.graphql";
export { default as searchMedia } from "./queries/searchMedia.graphql";
export { default as anilistGenresAndTags } from "./queries/anilistGenresAndTags.graphql";
export { default as anilistExternalSources } from "./queries/anilistExternalSources.graphql";
export { default as mediaListEntry } from "./queries/mediaListEntry.graphql";
export { default as getUserByName } from "./queries/getUserByName.graphql";
export { default as anilistUserHoverCard } from "./queries/anilistUserHoverCard.graphql";
export { default as profileActivity } from "./queries/profileActivity.graphql";
export { default as currentUser } from "./queries/currentUser.graphql";
export { default as animeThemesByExternalSite } from "./queries/animeThemesByExternalSite.graphql";
export { default as animeThemesArtistBySlug } from "./queries/animeThemesArtistBySlug.graphql";

// Basically normal grapql querys, but we want to dynamicly add pages so we can fetch over 50 entries with one query
// For example 250 entries are split into 5 pages, but they are all inside one query
import { default as anilistGetMediasWithIdsRaw } from "./queries/anilistGetMediasWithIds.graphql";
export const anilistGetMediasWithIds = multiPageFetchQueryGenerator(anilistGetMediasWithIdsRaw);

import { default as anilistGetCharacterIdsRaw } from "./queries/anilistGetCharacterIds.graphql";
export const anilistGetCharacterIds = multiPageFetchQueryGenerator(anilistGetCharacterIdsRaw);

import { default as anilistGetStaffWithIdsRaw } from "./queries/anilistGetStaffWithIds.graphql";
export const anilistGetStaffWithIds = multiPageFetchQueryGenerator(anilistGetStaffWithIdsRaw);

import { default as anilistGetStudiosWithIdsRaw } from "./queries/anilistGetStudiosWithIds.graphql";
export const anilistGetStudiosWithIds = multiPageFetchQueryGenerator(anilistGetStudiosWithIdsRaw);

import { default as anilistStudioMediaIdsRaw } from "./queries/anilistStudioMediaIds.graphql";
// Studio media pages can only have 25 entries
export const anilistStudioMediaIds = multiPageFetchQueryGenerator(anilistStudioMediaIdsRaw, 25);

import { default as anilistCharacterMediaIdsRaw } from "./queries/anilistCharacterMediaIds.graphql";
export const anilistCharacterMediaIds = multiPageFetchQueryGenerator(anilistCharacterMediaIdsRaw, 25);

import { default as anilistStaffCharacterMediaIdsRaw } from "./queries/anilistStaffCharacterMediaIds.graphql";
export const anilistStaffCharacterMediaIds = multiPageFetchQueryGenerator(anilistStaffCharacterMediaIdsRaw, 25);

import { default as anilistStaffMediaIdsRaw } from "./queries/anilistStaffMediaIds.graphql";
export const anilistStaffMediaIds = multiPageFetchQueryGenerator(anilistStaffMediaIdsRaw, 25);

// Generic Jikan post request urls
export const myAnimeListMediaById = ({ type, id }) => `https://api.tenrai.org/v1/${type}/${id}/full`;
export const myAnimeListMediaCharactersById = ({ id, type }) => `https://api.tenrai.org/v1/${type}/${id}/characters`;
export const myAnimeListCharacterById = ({ id }) => `https://api.tenrai.org/v1/characters/${id}/full`;
export const myAnimeListAnimeStaffById = ({ id }) => `https://api.tenrai.org/v1/anime/${id}/staff`;
export const myAnimeListStaffById = ({ id }) => `https://api.tenrai.org/v1/people/${id}/full`;
export const myAnimeListMangaStaffById = ({ id }) => `https://api.tenrai.org/v1/people?manga=${id}&limit=100`;
export const myAnimeListProducerById = ({ id }) => `https://api.tenrai.org/v1/producers/${id}/full`;
export const myAnimeListProducerMedia = ({ id, page }) => `https://api.tenrai.org/v1/anime?producers=${id}&limit=100&page=${page}&order_by=start_date&sort=desc`;
export const myAnimeListMediaRecommendationsById = ({ id, type }) => `https://api.tenrai.org/v1/${type}/${id}/recommendations`;
export const myAnimeListAnimeEpisodesById = ({ id, page }) => `https://api.tenrai.org/v1/anime/${id}/episodes?page=${page}`;
export const myAnimeListMediasByIds = ({ type, ids }) => `https://api.tenrai.org/v1/${type}?ids=${ids.join(",")}&limit=100`;
export const myAnimeListMediaSearch = ({ type, ...rest }) => `https://api.tenrai.org/v1/${type}?${objectToSearchParams(rest)}`;


// The expected input contains @1, @2 and @3 texts.
// We use these to split the text, repeat the right length of text, 
// and place the page number in the right place
// A page is generated for every pageSize entries of the count, starting from the firstPage
function multiPageFetchQueryGenerator(query, pageSize = 50) {
  return (count, firstPage = 1) => query.replace(/@1(.+)@3/, (_, query) => {
    const callback = i => `page${i + firstPage}${query.replace("@2", i + firstPage)}`;
    return arrayUtils.ArrayFromRange(callback, Math.ceil(count / pageSize)).join("");
  });
}

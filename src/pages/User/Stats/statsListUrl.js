import { COMBINED_LIST } from "@/constants/mediaLists.js";
import { STATS_FILTER_PARAMS } from "@/utils/userStatsUtils.js";

/**
 * Links from the stats to the media list keep the stats filters, so the list has the same entries that were counted
 * @param {{ userName: string, type: string, filters: Object<string, string[]> }} source What the shown stats were calculated from
 * @param {Object<string, string>} [params] These replace the stats filters that have the same name.
 * Planned entries are left out when the params don't have the userStatus
 */
export function statsListUrl(source, params = {}) {
  const urlParams = new URLSearchParams({ list: COMBINED_LIST, ...params });
  for (const name of STATS_FILTER_PARAMS) {
    if (name in params) continue;
    for (const value of source.filters[name]) {
      if (!(name === "userStatus" && value === "-PLANNING")) urlParams.append(name, value);
    }
  }
  if (!("userStatus" in params)) urlParams.append("userStatus", "-PLANNING");
  return "/user/" + source.userName + "/" + source.type + "/list?" + urlParams;
}

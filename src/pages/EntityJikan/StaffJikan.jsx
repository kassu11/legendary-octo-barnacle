import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { formatTimeToDate } from "@/utils/formatUtils.js";
import { malDescription, malMediaKey, malPersonName } from "@/utils/malUtils.js";
import { EntityPage } from "./EntityPage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

const VOICE_ACTING_ROLE = "Voice Acting";
const POSITION_SEPARATOR = /,\s*(?![^(]*\))/;

export function StaffJikan() {
  const params = useParams();
  const [staffData, setStaffData] = createSignal();
  const [staffLoading, setStaffLoading] = createSignal(false);
  createPageLoading(() => staffLoading() && !staffData());

  createEffect(() => {
    setPageTitle(`${staffData() ? malPersonName(staffData().name) : "Staff"} - LOB`);
  });

  const staffController = createCleanUpAbortController();
  let staffFetcher;
  createEffect(() => {
    const signal = staffController.abortAndRenew();
    staffFetcher = createJsonGetFetcher(queries.myAnimeListStaffById, { id: params.id }, signal);
    setStaffData(undefined);

    sendFetcher(staffFetcher, {
      name: "Tenrai staff",
      sessionCache: false,
      onFetch: () => staffController.disable(),
      onStart: () => setStaffLoading(true),
      onStop: () => setStaffLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === staffFetcher.cacheKey) setStaffData(res.data.data);
      }
    });
  });

  // The same media can have many voiced characters and staff positions
  const entries = createMemo(() => {
    if (!staffData()) return undefined;
    const entriesByKey = new Map();
    const entryOf = (type, media) => {
      const key = malMediaKey(type, media.mal_id);
      if (!entriesByKey.has(key)) entriesByKey.set(key, { key, type, media, filterRoles: new Set(), staffRole: { characters: [], staffRoles: [] } });
      return entriesByKey.get(key);
    };

    for (const { role, anime, character } of staffData().voices) {
      const entry = entryOf("anime", anime);
      entry.filterRoles.add(VOICE_ACTING_ROLE);
      if (role) entry.filterRoles.add(`${role} Character`);
      entry.staffRole.characters.push({
        character: { id: character.mal_id, name: { userPreferred: malPersonName(character.name) }, image: { large: character.images.webp.image_url } },
        characterRole: role,
      });
    }

    for (const type of ["anime", "manga"]) {
      for (const { position, [type]: media } of staffData()[type]) {
        const entry = entryOf(type, media);
        for (const role of position.split(POSITION_SEPARATOR)) {
          entry.staffRole.staffRoles.push(role);
          // Details in parentheses, like "Key Animation (eps 1, 3)", are left out of the filter
          entry.filterRoles.add(role.replace(/\s*\(.*\)\s*$/, ""));
        }
      }
    }
    return [...entriesByKey.values()];
  });

  const nativeName = () => [staffData().family_name, staffData().given_name].filter(Boolean).join(" ");

  return (
    <EntityPage
      typeSelect
      staffFilters
      cacheKey={`mal-staff-${params.id}`}
      loaded={!!staffData()}
      loading={staffLoading()}
      image={staffData()?.images.jpg.image_url}
      name={staffData() && malPersonName(staffData().name)}
      alternativeNames={staffData() && [nativeName(), ...staffData().alternate_names]}
      favourites={staffData()?.favorites}
      malUrl={staffData()?.url}
      websiteUrl={staffData()?.website_url}
      info={staffData()?.birthday ? [{ label: "Birth", text: formatTimeToDate(staffData().birthday) }] : []}
      description={malDescription(staffData()?.about)}
      entries={entries()}
    />
  );
}

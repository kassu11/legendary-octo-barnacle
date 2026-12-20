import { useSearchParams } from "@solidjs/router";
import { createMemo, createSignal } from "solid-js";
import { useParsedSearchParams } from "@/state/providers.js";
import { FilterSelect } from "@/components/filters/FilterSelect.scoped.jsx";
import { GenreIcon, TagsIcon } from "@/assets/icons.jsx";

export const [anilistGenresAndTagsData, setAnilistGenresAndTagsData] = createSignal(undefined, { equals: false });

export function MediaGenresAndTagsSelect(props) {
  const parsedSearchParams = useParsedSearchParams();
  const [, setSearchParams] = useSearchParams();

  const showAdult = () => {
    const { age } = parsedSearchParams();
    return age === "any" || age === "rx";
  };

  const genreOptions = createMemo(() => {
    const genres = anilistGenresAndTagsData()?.genres || [];
    return showAdult() ? genres : genres.filter(genre => !genre.isAdult);
  });

  const tagOptions = createMemo(() => {
    const tags = anilistGenresAndTagsData()?.tags || [];
    return showAdult() ? tags : tags.filter(tag => !tag.isAdult);
  });

  const genreValues = createMemo(() => {
    const { genres, excludedGenres } = parsedSearchParams();
    return [...genres, ...excludedGenres.map(id => "-" + id)];
  });

  const tagValues = createMemo(() => {
    const { tags, excludedTags } = parsedSearchParams();
    return [...tags, ...excludedTags.map(id => "-" + id)];
  });

  return (
    <>
      <FilterSelect
        param="genre"
        excludable
        noEscapeCancel
        tooltip="Broad categories of the story. Click once to include, twice to exclude. Hover a genre to see its description"
        each={genreOptions()}
        value={genreValues()}
        setSearchParams={query => setSearchParams(query, { replace: true })}
        icon={<GenreIcon />}
        button="Genre"
        loading={props.loading}
        emptyText={props.loading ? "Loading list" : "Failed to fetch Anilist genres"}
      />
      <FilterSelect
        param="tag"
        excludable
        noEscapeCancel
        tooltip="Specific themes, settings and character traits. Click once to include, twice to exclude. Hover a tag to see its description"
        each={tagOptions()}
        value={tagValues()}
        setSearchParams={query => setSearchParams(query, { replace: true })}
        icon={<TagsIcon />}
        button="Tag"
        loading={props.loading}
        emptyText={props.loading ? "Loading list" : "Failed to fetch Anilist tags"}
      />
    </>
  );
}

onmessage = ({ data: { data, type, cacheKey } }) => {
  postMessage({ cacheKey, type, ...calculateGenres(data) });
};

const MEDIA_PER_GENRE = 5;

const maxScores = {
  POINT_100: 100,
  POINT_10_DECIMAL: 10,
  POINT_10: 10,
  POINT_5: 5,
  POINT_3: 3,
};

function createGenreSet() {
  return { totals: { count: 0, minutesWatched: 0, chaptersRead: 0 }, genres: {} };
}

function createGenre(genre) {
  return {
    genre,
    count: 0,
    meanScore: 0,
    minutesWatched: 0,
    chaptersRead: 0,
    media: [],
    scoreSum: 0,
    scoreCount: 0,
  };
}

function calculateGenres(collection) {
  const scoreFormat = collection.user.mediaListOptions.scoreFormat;
  const started = createGenreSet();
  const planned = createGenreSet();
  const scores = new Map();

  // Custom lists repeat the entries of the status lists, and entries hidden from the status lists are only in the custom lists
  const countedMediaIds = new Set();
  for (const list of collection.lists) {
    for (const entry of list.entries) {
      const { media } = entry;
      if (countedMediaIds.has(media.id)) continue;
      countedMediaIds.add(media.id);

      const isPlanned = entry.status === "PLANNING";
      const set = isPlanned ? planned : started;
      const repeat = entry.repeat || 0;
      const progress = entry.progress || 0;
      const minutesWatched = isPlanned
        ? (media.episodes || 0) * (media.duration || 0)
        : (progress + repeat * (media.episodes || progress)) * (media.duration || 0);
      const chaptersRead = isPlanned ? media.chapters || 0 : progress + repeat * (media.chapters || progress);
      scores.set(media, entry.score || 0);

      set.totals.count++;
      set.totals.minutesWatched += minutesWatched;
      set.totals.chaptersRead += chaptersRead;

      for (const genreName of media.genres) {
        set.genres[genreName] ??= createGenre(genreName);
        const genre = set.genres[genreName];
        genre.count++;
        genre.minutesWatched += minutesWatched;
        genre.chaptersRead += chaptersRead;
        genre.media.push(media);
        if (entry.score > 0) {
          genre.scoreSum += entry.score;
          genre.scoreCount++;
        }
      }
    }
  }

  const byScore = (a, b) => scores.get(b) - scores.get(a) || b.popularity - a.popularity;
  const finishSet = set => {
    const genres = Object.values(set.genres);
    for (const genre of genres) {
      genre.meanScore = genre.scoreCount ? Math.round(genre.scoreSum / genre.scoreCount * 100) / 100 : 0;
      genre.media = genre.media.sort(byScore).slice(0, MEDIA_PER_GENRE);
      delete genre.scoreSum;
      delete genre.scoreCount;
    }
    return { totals: set.totals, genres };
  };

  return { maxScore: maxScores[scoreFormat] ?? 10, started: finishSet(started), planned: finishSet(planned) };
}

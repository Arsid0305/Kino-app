import type { Movie } from './movieTypes';
import type { CloudLibrary } from './supabaseMovieStore';
import { getMovieDedupKey } from './movieIdentity';

function restoreList<T extends Movie>(current: T[], before: T[], key: string): T[] {
  const list = current.filter(movie => getMovieDedupKey(movie) !== key);
  const index = before.findIndex(movie => getMovieDedupKey(movie) === key);
  if (index >= 0) list.splice(index, 0, before[index]);
  return list;
}

// Отмена несохранённого изменения одного фильма. Весь прежний снимок не возвращаем:
// пока шёл запрос, могли измениться и сохраниться другие фильмы.
export function restoreMovie(current: CloudLibrary, before: CloudLibrary, key: string): CloudLibrary {
  return {
    watched: restoreList(current.watched, before.watched, key),
    watchlist: restoreList(current.watchlist, before.watchlist, key),
    dismissed: restoreList(current.dismissed, before.dismissed, key),
  };
}

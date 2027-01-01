import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Movie, WatchedMovie } from '@/lib/movieTypes';
import type { ParseResult } from '@/lib/fileParser';

const { store, auth, ui } = vi.hoisted(() => ({
  store: {
    loadCloudLibrary: vi.fn(),
    insertNewWatchedMovies: vi.fn(),
    insertNewWatchlistMovies: vi.fn(),
    removeFromCloudLists: vi.fn(),
    upsertWatchedMovie: vi.fn(),
    upsertWatchlistMovie: vi.fn(),
    upsertDismissedMovie: vi.fn(),
  },
  auth: { onChange: (_event: string, _session: unknown) => {} },
  ui: {} as {
    load: (result: ParseResult) => Promise<{ watched: number; toWatch: number }>;
    watchlist: Movie[];
    add: (movie: Movie) => void;
  },
}));
const session = () => ({ access_token: 't', user: { id: 'u' } });
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: session() } }),
      onAuthStateChange: (onChange: typeof auth.onChange) => {
        auth.onChange = onChange;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  },
}));
vi.mock('@/lib/supabaseMovieStore', () => store);
vi.mock('@/components/AiAdvisor', () => ({
  AiAdvisor: (props: { watchlistMovies: Movie[]; onAddToWatchlist: (movie: Movie) => void }) => {
    ui.watchlist = props.watchlistMovies;
    ui.add = props.onAddToWatchlist;
    return null;
  },
}));
vi.mock('@/components/FileUpload', () => ({
  FileUpload: (props: { onMoviesLoaded: typeof ui.load }) => { ui.load = props.onMoviesLoaded; return null; },
}));
vi.mock('@/components/AuthPanel', () => ({ AuthPanel: ({ syncStatus }: { syncStatus: string }) => <p>{syncStatus}</p> }));

import Index from '@/pages/Index';

const movie = (titleRu: string, extra: Partial<WatchedMovie> = {}) => ({
  id: titleRu, title: titleRu, titleRu, year: 2000, genre: ['драма'], mood: [], duration: 100, description: '', director: '',
  forCompany: 'any', timeOfDay: ['evening'], format: 'medium', type: 'film', ...extra,
}) as WatchedMovie;
const titles = () => ui.watchlist.map(m => m.titleRu);

const open = async () => {
  render(<Index />);
  await screen.findByText('Синхронизировано с Supabase');
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  Object.values(store).forEach(fn => fn.mockReset().mockResolvedValue(undefined));
  store.loadCloudLibrary.mockImplementation(async () => ({
    watched: [movie('Престиж', { rating: 9, notes: 'моё' })],
    watchlist: [movie('Престиж'), movie('Дюна')],
    dismissed: [],
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('сохранность списков', () => {
  it('новая оценка в «Истории» оставляет фильм в «Буду смотреть»', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: /История/ }));
    fireEvent.click(await screen.findByText('Престиж'));
    fireEvent.click(await screen.findByText('Сохранить оценку'));

    await waitFor(() => expect(store.upsertWatchedMovie).toHaveBeenCalled());
    expect(store.upsertWatchedMovie.mock.calls[0][1]).toEqual(['dismissed']);
    expect(titles()).toEqual(['Престиж', 'Дюна']);
  });

  it('повторная загрузка файла добавляет только новое', async () => {
    await open();
    let added;
    await act(async () => {
      added = await ui.load({
        watched: [movie('Престиж', { rating: 5 }), movie('Дюна', { rating: 8 }), movie('Новый', { rating: 7 })],
        toWatch: [movie('Дюна'), movie('Престиж'), movie('Другой')],
      });
    });

    const inserted = (fn: typeof store.insertNewWatchedMovies) => fn.mock.calls[0][0].map((m: Movie) => m.titleRu);
    expect(inserted(store.insertNewWatchedMovies)).toEqual(['Дюна', 'Новый']);
    expect(inserted(store.insertNewWatchlistMovies)).toEqual(['Другой']);
    expect(added).toEqual({ watched: 2, toWatch: 1 });
    expect(store.removeFromCloudLists).not.toHaveBeenCalled();
  });

  it('при отказе облака изменение отменяется, соседнее сохранённое остаётся', async () => {
    await open();
    let fail = (_e: Error) => {};
    store.upsertWatchlistMovie.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    act(() => { ui.add(movie('Не сохранится')); });
    await act(async () => { ui.add(movie('Сохранится')); });
    expect(titles()).toContain('Не сохранится');

    store.loadCloudLibrary.mockRejectedValue(new Error('нет сети'));
    await act(async () => { fail(new Error('нет сети')); });
    expect(titles()).toEqual(['Сохранится', 'Престиж', 'Дюна']);
  });

  it('обновление токена не перезагружает библиотеку', async () => {
    await open();
    await act(async () => { auth.onChange('TOKEN_REFRESHED', session()); });
    expect(store.loadCloudLibrary).toHaveBeenCalledTimes(1);
  });

  it('фильм, добавленный во время загрузки, не пропадает с экрана', async () => {
    const old = { watched: [], watchlist: [], dismissed: [] };
    let answer = (_library: unknown) => {};
    store.loadCloudLibrary
      .mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }))
      .mockResolvedValueOnce({ ...old, watchlist: [movie('Менталист')] });
    render(<Index />);
    await waitFor(() => expect(store.loadCloudLibrary).toHaveBeenCalledTimes(1));
    await act(async () => { ui.add(movie('Менталист')); });
    await act(async () => { answer(old); });

    await screen.findByText('Синхронизировано с Supabase');
    expect(titles()).toEqual(['Менталист']);
  });
});

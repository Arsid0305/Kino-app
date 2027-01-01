import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const session = { access_token: 't', user: { id: 'u' } };
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
vi.mock('@/lib/supabaseMovieStore', () => ({
  loadCloudLibrary: async () => ({ watched: [], watchlist: [], dismissed: [] }),
  upsertWatchlistMovie: async () => {},
  upsertDismissedMovie: async () => {},
}));
vi.mock('@/components/AiAdvisor', () => ({ AiAdvisor: () => null }));
vi.mock('@/components/AuthPanel', () => ({ AuthPanel: ({ syncStatus }: { syncStatus: string }) => <p>{syncStatus}</p> }));

import Index from '@/pages/Index';

const first = { titleRu: 'Только убийства в здании', title: 'Only Murders in the Building', year: 2021, type: 'series' };
// Тот же сериал, но модель перевела название иначе.
const renamed = { ...first, titleRu: 'Убийства в одном здании' };
const fresh = { titleRu: 'Хитрости', title: 'Hacks', year: 2021, type: 'series' };

describe('повторы в «Подборе»', () => {
  const bodies: { forbiddenTitles: string[] }[] = [];

  beforeEach(() => {
    bodies.length = 0;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body));
      const recommendations = bodies.length === 1 ? [first] : [renamed, fresh];
      return { ok: true, json: async () => ({ recommendations }) };
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(['Смотрю!', 'Другой'])('после «%s» на последней карточке фильм не предлагается снова', async button => {
    render(<Index />);
    await screen.findByText('Синхронизировано с Supabase');
    fireEvent.click(screen.getByText('ПОДОБРАТЬ ФИЛЬМ'));
    await screen.findByText(first.titleRu);
    fireEvent.click(screen.getByText(button));

    await screen.findByText(fresh.titleRu);
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1].forbiddenTitles).toContain('only murders in the building');
    expect(screen.queryByText(renamed.titleRu)).toBeNull();
  });
});

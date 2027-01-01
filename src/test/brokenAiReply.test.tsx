import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const session = { access_token: 't', user: { id: 'u', is_anonymous: true } };
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session } }) } },
}));

import { AiAdvisor } from '@/components/AiAdvisor';
import { ErrorBoundary } from '@/components/ErrorBoundary';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('неожиданный ответ ИИ', () => {
  it('жанр строкой и пустая карточка не роняют чат', async () => {
    Element.prototype.scrollTo = vi.fn() as typeof Element.prototype.scrollTo;
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({ message: 'Вот', suggestions: [null, { titleRu: 'Дюна', year: 2021, genre: 'фантастика, драма' }] }),
    }));
    render(<AiAdvisor session={session as never} watchedMovies={[]} watchlistMovies={[]} dismissedMovies={[]}
      filters={{} as never} onAddToWatchlist={() => {}} onRateMovie={() => {}} onDismissMovie={() => {}} />);
    fireEvent.click(screen.getByRole('button'));
    const input = await screen.findByPlaceholderText(/Например/);
    fireEvent.change(input, { target: { value: 'что посмотреть' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect((await screen.findAllByText('Дюна')).length).toBeGreaterThan(0);
    expect(screen.getByText('фантастика')).toBeInTheDocument();
  });

  it('ошибка отрисовки показывает экран с кнопкой, а не пустоту', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => { throw new Error('сломано'); };
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByText('Обновить')).toBeInTheDocument();
  });
});

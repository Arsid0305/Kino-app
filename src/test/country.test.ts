import { describe, expect, it, vi, afterEach } from 'vitest';
import { matchesCountry } from '@/lib/country';
import { getRecommendation } from '@/lib/movieEngine';
import { requestGlobalRecommendation } from '@/lib/globalRecommendation';
import { buildFilterSummary } from '@/lib/tasteProfile';
import { COUNTRY_GROUPS } from '@/lib/movieTypes';
import type { FilterState, Movie } from '@/lib/movieTypes';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } },
}));

const filters = (country: string | null): FilterState => ({
  type: null, timeOfDay: null, context: null, format: null,
  genre: null, country, mood: null, company: null,
});

const movie = (titleRu: string, country?: string): Movie => ({
  id: titleRu, title: titleRu, titleRu, year: 2020, genre: ['драма'], duration: 100,
  mood: [], description: '', director: '', forCompany: 'any',
  timeOfDay: [], format: 'medium', country,
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('matchesCountry', () => {
  it('совместное производство подходит под каждую страну', () => {
    expect(matchesCountry('США, Великобритания', 'Великобритания')).toBe(true);
    expect(matchesCountry('США, Великобритания', 'Франция')).toBe(false);
  });

  it('понимает варианты записи', () => {
    expect(matchesCountry('Великобритания, Германия (ФРГ)', 'Германия')).toBe(true);
    expect(matchesCountry('США, Корея Южная', 'Южная Корея')).toBe(true);
    expect(matchesCountry('Англия', 'Великобритания')).toBe(true);
  });

  it('СССР и Россия — разные страны, пустая страна не подходит', () => {
    expect(matchesCountry('СССР', 'Россия')).toBe(false);
    expect(matchesCountry(undefined, 'Россия')).toBe(false);
  });
});

describe('COUNTRY_GROUPS', () => {
  it('без повторов, вторая группа по алфавиту', () => {
    const all = COUNTRY_GROUPS.flatMap(g => g.options);
    expect(new Set(all).size).toBe(all.length);
    const rest = COUNTRY_GROUPS[1].options;
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, 'ru')));
  });
});

describe('фильтр по стране в подборе', () => {
  it('локальный подбор берёт только выбранную страну', () => {
    const extra = [movie('Наш', 'Россия'), movie('Французский', 'Франция, Бельгия'), movie('Без страны')];
    for (const r of [0, 0.5, 0.99]) {
      vi.spyOn(Math, 'random').mockReturnValue(r);
      expect(getRecommendation(filters('Франция'), [], extra)?.titleRu).toBe('Французский');
    }
    expect(getRecommendation(filters('Япония'), [], extra)).toBeNull();
  });

  it('страна уходит в запрос, чужая страна из ответа ИИ отсеивается', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({
      recommendations: [movie('Наш', 'Россия'), movie('Французский', 'Франция'), movie('Без страны')],
    })));
    vi.stubGlobal('fetch', fetchMock);

    const result = await requestGlobalRecommendation(filters('Франция'), [], []);
    expect(result.map(m => m.titleRu)).toEqual(['Французский', 'Без страны']);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).filters)
      .toEqual(buildFilterSummary(filters('Франция')));
    expect(buildFilterSummary(filters('Франция'))[0]).toContain('Франция');
  });
});

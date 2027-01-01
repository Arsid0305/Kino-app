// Страна производства: сравнение выбранной в фильтре страны с полем movie.country.
// В поле бывает несколько стран через запятую («США, Великобритания») —
// совместное производство подходит под каждую из них.

const ALIASES: Record<string, string> = {
  usa: 'сша',
  англия: 'великобритания',
  фрг: 'германия',
  гдр: 'германия',
  рф: 'россия',
  'советский союз': 'ссср',
  'корея южная': 'южная корея', // так пишет Кинопоиск
  корея: 'южная корея',
  'республика корея': 'южная корея',
};

function normalizeCountry(raw: string): string {
  // «Германия (ФРГ)» → «германия»
  const name = raw.replace(/\(.*?\)/g, '').trim().toLowerCase();
  return ALIASES[name] ?? name;
}

export function matchesCountry(movieCountry: string | undefined, selected: string): boolean {
  if (!movieCountry) return false;
  const target = normalizeCountry(selected);
  return movieCountry.split(/[,;/]/).some(part => normalizeCountry(part) === target);
}

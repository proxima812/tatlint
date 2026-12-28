/**
 * Прогоняет линтер по случайным статьям татарской Википедии и печатает находки с контекстом.
 * Тексты кешируются в .scout/ и в репозиторий не попадают.
 * Сбор новых статей ограничен по времени (--budget, секунды): Википедия режет частые запросы.
 *
 *   npm run scout                      новые статьи, сколько успеет за минуту
 *   npm run scout -- --cached          все статьи из кеша, без сети
 *   npm run scout -- --title "Казан" --only vowel-harmony
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { lint } from '../src/index.ts';

const { values } = parseArgs({
  options: {
    count: { type: 'string', default: '40' },
    budget: { type: 'string', default: '55' },
    cached: { type: 'boolean' },
    title: { type: 'string', multiple: true },
    only: { type: 'string', multiple: true },
    limit: { type: 'string', default: '15' },
  },
});

interface Page { title: string; length?: number; extract?: string }

const deadline = Date.now() + Number(values.budget) * 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function query(params: Record<string, string>): Promise<Page[]> {
  const url = new URL('https://tt.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', maxlag: '5', ...params,
  }).toString();
  let res = await fetch(url, { headers: { 'user-agent': 'tatlint-scout/0.1' } });
  for (let attempt = 1; res.status === 429 && attempt <= 4; attempt++) {
    const wait = Number(res.headers.get('retry-after')) || attempt * 10;
    if (Date.now() + wait * 1000 > deadline) break;
    console.error(`Википедия просит подождать ${wait} с`);
    await sleep(wait * 1000);
    res = await fetch(url, { headers: { 'user-agent': 'tatlint-scout/0.1' } });
  }
  if (!res.ok) throw new Error(`Википедия ответила ${res.status}`);
  const body = (await res.json()) as { query?: { pages?: Page[] } };
  return body.query?.pages ?? [];
}

/** Полный текст API отдаёт только по одной статье, поэтому между запросами пауза. */
async function extracts(titles: string[]): Promise<Page[]> {
  const pages: Page[] = [];
  for (const title of titles) {
    if (Date.now() > deadline) break;
    try {
      pages.push(...(await query({ prop: 'extracts', explaintext: '1', titles: title })));
    } catch (error) {
      if (pages.length === 0) throw error;
      console.error(`Сбор остановлен: ${(error as Error).message}`);
      break;
    }
    await sleep(1000);
  }
  return pages;
}

/** Короткие заготовки про реки и сёла однотипны и ничего не проверяют, берём статьи от 6 КБ. */
async function randomTitles(count: number): Promise<string[]> {
  const titles = new Set<string>();
  for (let i = 0; i < 10 && titles.size < count; i++) {
    const batch = await query({ generator: 'random', grnnamespace: '0', grnlimit: '500', prop: 'info' });
    for (const p of batch) if ((p.length ?? 0) > 6000) titles.add(p.title);
    await sleep(1000);
  }
  return [...titles].slice(0, count);
}

mkdirSync('.scout', { recursive: true });
const pages: Page[] = values.cached
  ? readdirSync('.scout')
      .filter((name) => name.endsWith('.txt'))
      .map((name) => ({ title: name.slice(0, -4), extract: readFileSync(`.scout/${name}`, 'utf8') }))
  : await extracts(values.title ?? (await randomTitles(Number(values.count))));

const byRule = new Map<string, string[]>();
let words = 0;
for (const { title, extract = '' } of pages) {
  if (!values.cached) writeFileSync(`.scout/${title.replace(/[/\\:]/g, '_').slice(0, 80)}.txt`, extract);
  words += extract.match(/\p{L}+/gu)?.length ?? 0;
  for (const f of lint(extract, values.only ? { only: values.only } : {})) {
    const context = extract.slice(Math.max(0, f.start - 40), f.end + 40).replace(/\s+/g, ' ');
    const line = `[${title}] ${f.text}${f.suggestion ? ` → ${f.suggestion}` : ''}\n      …${context}…`;
    byRule.set(f.ruleId, [...(byRule.get(f.ruleId) ?? []), line]);
  }
}

console.log(`Статей: ${pages.length}, слов: ${words}`);
for (const [id, lines] of byRule) {
  console.log(`\n## ${id}: ${lines.length}`);
  for (const line of lines.slice(0, Number(values.limit))) console.log(`  - ${line}`);
}

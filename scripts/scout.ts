/**
 * Прогоняет линтер по случайным статьям татарской Википедии и печатает находки с контекстом.
 * Тексты кешируются в .scout/ и в репозиторий не попадают.
 * Статьи берутся по 50 за запрос, поэтому сбор занимает секунды и не упирается в лимиты.
 *
 *   npm run scout                      новые статьи
 *   npm run scout -- --cached          все статьи из кеша, без сети
 *   npm run scout -- --title "Казан" --only vowel-harmony
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { lint } from '../src/index.ts';
import { wikitextToPlain } from './wikitext.ts';

const { values } = parseArgs({
  options: {
    count: { type: 'string', default: '150' },
    budget: { type: 'string', default: '55' },
    cached: { type: 'boolean' },
    title: { type: 'string', multiple: true },
    only: { type: 'string', multiple: true },
    limit: { type: 'string', default: '15' },
  },
});

interface Article { title: string; text: string }
interface Page { title: string; length?: number; revisions?: { slots: { main: { content?: string } } }[] }

const BATCH = 50;
const deadline = Date.now() + Number(values.budget) * 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function query(params: Record<string, string>): Promise<Page[]> {
  const res = await fetch('https://tt.wikipedia.org/w/api.php', {
    method: 'POST',
    headers: { 'user-agent': 'tatlint-scout/0.1' },
    body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', maxlag: '5', ...params }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Википедия ответила ${res.status}`);
  const body = (await res.json()) as { query?: { pages?: Page[] }; error?: { info: string } };
  if (body.error) throw new Error(`Википедия отказала: ${body.error.info}`);
  return body.query?.pages ?? [];
}

async function fetchArticles(titles: string[]): Promise<Article[]> {
  const articles: Article[] = [];
  for (let i = 0; i < titles.length && Date.now() < deadline; i += BATCH) {
    if (i > 0) await sleep(1500);
    try {
      const pages = await query({
        prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: titles.slice(i, i + BATCH).join('|'),
      });
      for (const p of pages) {
        const text = wikitextToPlain(p.revisions?.[0]?.slots.main.content ?? '');
        if (text) articles.push({ title: p.title, text });
      }
    } catch (error) {
      if (articles.length === 0) throw error;
      console.error(`Сбор остановлен: ${(error as Error).message}`);
      break;
    }
  }
  return articles;
}

/** Короткие заготовки однотипны и ничего не проверяют, берём статьи от 5 КБ. */
async function randomTitles(count: number): Promise<string[]> {
  const titles = new Set<string>();
  while (titles.size < count && Date.now() < deadline) {
    const batch = await query({ generator: 'random', grnnamespace: '0', grnlimit: '500', prop: 'info' });
    for (const p of batch) if ((p.length ?? 0) > 5000) titles.add(p.title);
    await sleep(1500);
  }
  return [...titles].slice(0, count);
}

mkdirSync('.scout', { recursive: true });
const articles: Article[] = values.cached
  ? readdirSync('.scout')
      .filter((name) => name.endsWith('.txt'))
      .map((name) => ({ title: name.slice(0, -4), text: readFileSync(`.scout/${name}`, 'utf8') }))
  : await fetchArticles(values.title ?? (await randomTitles(Number(values.count))));

interface Group { line: string; count: number }
const byRule = new Map<string, Map<string, Group>>();
let words = 0;
for (const { title, text } of articles) {
  if (!values.cached) writeFileSync(`.scout/${title.replace(/[/\\:]/g, '_').slice(0, 80)}.txt`, text);
  words += text.match(/\p{L}+/gu)?.length ?? 0;
  for (const f of lint(text, values.only ? { only: values.only } : {})) {
    // Статьи, созданные ботом по шаблону, дают десятки одинаковых находок: показываем одну.
    const key = `${f.text}|${text.slice(f.end, f.end + 12)}`;
    const groups = byRule.get(f.ruleId) ?? new Map<string, Group>();
    byRule.set(f.ruleId, groups);
    const known = groups.get(key);
    if (known) { known.count++; continue; }
    const context = text.slice(Math.max(0, f.start - 40), f.end + 40).replace(/\s+/g, ' ');
    const hint = f.suggestion === undefined ? '' : ` → ${f.suggestion}`;
    groups.set(key, { count: 1, line: `[${title}] ${f.text}${hint}\n      …${context}…` });
  }
}

console.log(`Статей: ${articles.length}, слов: ${words}`);
for (const [id, groups] of byRule) {
  const all = [...groups.values()].sort((a, b) => b.count - a.count);
  console.log(`\n## ${id}: ${all.reduce((n, g) => n + g.count, 0)}, разных: ${all.length}`);
  for (const { line, count } of all.slice(0, Number(values.limit))) {
    console.log(`  - ${count > 1 ? `×${count} ` : ''}${line}`);
  }
}

import type { Rule } from '../types.ts';
import { CASE_ENDINGS, POSSESSIVE_ENDINGS } from '../tatar.ts';

const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(\\p{Script=Cyrillic}{2,}?)(лар|ләр|(?<=[мнң])(?:нар|нәр))((?:${POSSESSIVE_ENDINGS}|${CASE_ENDINGS})?)(?![\\p{L}\\p{M}])`,
  'giu',
);

const TO_FRONT: Record<string, string> = { а: 'ә', ы: 'е' };
const TO_BACK: Record<string, string> = { ә: 'а', е: 'ы' };

/**
 * Основы, которые выглядят твёрдыми, но принимают мягкий аффикс. Общего признака нет,
 * поэтому слово добавляется только по данным об употреблении (docs/rules.md).
 */
const SOFT_EXCEPTIONS = /^фирка$/iu;

/**
 * «Мәларен»: в названии с короткой «основой» «лар/ләр» чаще всего часть корня.
 * Слово целиком заглавными так не распознать, поэтому оно проверяется.
 */
function looksLikeName(word: string, stem: string): boolean {
  return stem.length <= 2 && /^\p{Lu}.*\p{Ll}/u.test(word);
}

/**
 * Судим только об основах, где ряд однозначен. «е», «и», «э», «я», «ю», «ь» встречаются
 * в заимствованиях обоих рядов («университетлар», «рольләр»), поэтому сами по себе не считаются.
 */
function harmonyOf(stem: string): 'front' | 'back' | undefined {
  const s = stem.toLowerCase();
  if (SOFT_EXCEPTIONS.test(s)) return undefined;
  if (/[әөү]/.test(s) && !/[аоуыяюёь]/.test(s)) return 'front';
  // «китап», «депутат»: «и» и «е» перед твёрдой последней гласной ничего не меняют.
  if (/[аоуы][^аоуыеи]*$/.test(s) && !/[әөүэяюёь]/.test(s)) return 'back';
  return undefined;
}

export const vowelHarmony: Rule = {
  id: 'vowel-harmony',
  severity: 'error',
  description: 'Аффикс -лар/-ләр не согласован с основой',
  source: 'Закон сингармонизма; docs/rules.md#vowel-harmony',
  *check(text) {
    for (const m of text.matchAll(PATTERN)) {
      const [word, stem = '', plural = '', ending = ''] = m;
      if (looksLikeName(word, stem)) continue;
      const expected = harmonyOf(stem);
      const actual = /ә/i.test(plural) ? 'front' : 'back';
      if (!expected || expected === actual) continue;
      const map = expected === 'front' ? TO_FRONT : TO_BACK;
      const fixed = [...(plural + ending)]
        .map((ch) => {
          const swapped = map[ch.toLowerCase()];
          return swapped ? (ch === ch.toLowerCase() ? swapped : swapped.toUpperCase()) : ch;
        })
        .join('');
      yield {
        start: m.index,
        end: m.index + word.length,
        message: `Основа ${expected === 'front' ? 'мягкая' : 'твёрдая'}, а аффикс ${actual === 'front' ? 'мягкий' : 'твёрдый'}`,
        suggestion: stem + fixed,
      };
    }
  },
};

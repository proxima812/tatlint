import type { Rule } from '../types.ts';
import { CASE_ENDINGS, POSSESSIVE_ENDINGS, toHarmony } from '../tatar.ts';

const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(\\p{Script=Cyrillic}{2,}?)(лар|ләр|(?<=[мнң])(?:нар|нәр))((?:${POSSESSIVE_ENDINGS}|${CASE_ENDINGS})?)(?![\\p{L}\\p{M}])`,
  'giu',
);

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

/**
 * «гастролләр», «шигырләр»: мог быть потерян мягкий знак («гастрольләр», «шигырьләр»),
 * а мог быть перепутан аффикс («журналлар», «җырлар»). По форме это не отличить,
 * поэтому после «л» и «р» замену не подсказываем.
 */
function mayHaveLostSoftSign(stem: string, actual: 'front' | 'back'): boolean {
  return actual === 'front' && /[лр]$/iu.test(stem);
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
      const message = `Основа ${expected === 'front' ? 'мягкая' : 'твёрдая'}, а аффикс ${actual === 'front' ? 'мягкий' : 'твёрдый'}`;
      const position = { start: m.index, end: m.index + word.length };
      if (mayHaveLostSoftSign(stem, actual)) {
        yield { ...position, message: `${message}; возможно, в основе пропущен «ь»` };
      } else {
        yield { ...position, message, suggestion: stem + toHarmony(plural + ending, expected) };
      }
    }
  },
};

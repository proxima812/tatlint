import { CASE_ENDINGS, POSSESSIVE_ENDINGS, toHarmony } from '../tatar.ts';
import type { Rule } from '../types.ts';

const ENDINGS = `${CASE_ENDINGS}|${POSSESSIVE_ENDINGS}`;

/**
 * Число, аффикс и остаток слова. Слитно или через дефис, через пробел — только «нчы/нче»:
 * «5 га» это гектары, «да» и «та» бывают частицами. Дроби, время, номера с точкой или дробной
 * чертой и цифры внутри обозначения («А4») не берутся. Оба lookbehind пускают только в начало
 * ряда цифр, поэтому время линейное.
 */
const PATTERN = new RegExp(
  '(?<![\\p{L}\\p{M}\\p{N}])(?<!\\p{N}[.,:/⁄\'’])(\\d+)' +
    '([-‐‑]?|[ \\u00A0](?=нч[ые]))' +
    '(нчы|нче|дан|дән|тан|тән|нан|нән|ның|нең|лар|ләр|нар|нәр|да|дә|та|тә|га|гә|ка|кә|ны|не)' +
    '([\\p{L}\\p{M}]*)',
  'giu',
);

/** После «нчы/нче» остальное слово не разбирается; после «лар» — только окончания; прочие аффиксы кончают слово. */
const ORDINAL = /^нч/iu;
const PLURAL = /^[лн][аә]р$/iu;
const KNOWN_TAIL = new RegExp(`^(?:${ENDINGS})?$`, 'iu');

/**
 * Ряд последнего произносимого слова числа. Ноль, числа с нулём впереди (в том числе группа «000»
 * в «1 000 000») и круглые миллионы читаются неоднозначно.
 */
function harmonyOf(digits: string): 'front' | 'back' | undefined {
  if (digits.startsWith('0') || digits.endsWith('000000')) return undefined;
  const unit = digits.at(-1);
  if (unit !== '0') return unit === '6' || unit === '9' ? 'back' : 'front';
  const ten = digits.at(-2);
  // Две последние цифры «00»: «йөз» или «мең», оба мягкие.
  return '13469'.includes(ten!) ? 'back' : 'front';
}

export const numeralSuffix: Rule = {
  id: 'numeral-suffix',
  severity: 'error',
  description: 'Аффикс после цифр не согласован с числом',
  source: 'Закон сингармонизма; docs/rules.md#numeral-suffix',
  *check(text) {
    for (const m of text.matchAll(PATTERN)) {
      const [whole, digits = '', separator = '', affix = '', tail = ''] = m;
      if (!ORDINAL.test(affix) && !(PLURAL.test(affix) ? KNOWN_TAIL.test(tail) : tail === '')) continue;
      const expected = harmonyOf(digits);
      const actual = /[әе]/i.test(affix) ? 'front' : 'back';
      if (!expected || expected === actual) continue;
      yield {
        start: m.index,
        end: m.index + whole.length,
        message: `Число читается с ${expected === 'front' ? 'мягким' : 'твёрдым'} словом на конце, а аффикс ${actual === 'front' ? 'мягкий' : 'твёрдый'}`,
        // Незнакомый остаток слова не переписываем: замена наполовину спрятала бы ошибку.
        ...(KNOWN_TAIL.test(tail) && { suggestion: digits + separator + toHarmony(affix + tail, expected) }),
      };
    }
  },
};

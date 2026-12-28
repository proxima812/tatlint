import type { Rule } from '../types.ts';
import { CASE_ENDINGS } from '../tatar.ts';

const NUMERALS =
  'ике|өч|дүрт|биш|алты|җиде|сигез|тугыз|ун|егерме|утыз|кырык|илле|алтмыш|җитмеш|сиксән|туксан|йөз|мең';

// Формы принадлежности («өч уллары») не берём: там -лар может относиться к владельцу.
const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}\\p{M}-])(?:${NUMERALS}|(?<![:.,–—][ ]?)\\d{1,3})[ \\u00A0]+` +
    `((\\p{Script=Cyrillic}{2,})(лар|ләр|(?<=[мнң])(?:нар|нәр))(${CASE_ENDINGS})?)(?![\\p{L}\\p{M}])`,
  'giu',
);

/** Местоимения и слова, где «лар» входит в корень. */
const NOT_PLURAL = /^(?:дол|бо|шу|теге|монда|анда)$/iu;

/** «90 еллар», «30 яшьләр», «ун сәгатьләрдә» — приблизительное время и возраст. */
const APPROXIMATE = /^(?:ел|яшь|сәгать)$/iu;

/**
 * «Ике еллыклар» (двулетние растения): числительное входит в слово с -лык/-лек и ничего не считает.
 * В корнях «балык», «халык», «бүлек», «ярлык» это не суффикс, их числительное считает как обычно.
 */
const DERIVED = /л[ые]к$/iu;
const ROOT_WITH_LYK = /^(?:балык|халык|бүлек|ярлык)$/iu;

export const numeralPlural: Rule = {
  id: 'numeral-plural',
  severity: 'warning',
  description: 'Множественное число после числительного',
  source: 'Сабиров Р. А. Самоучитель татарского языка, §3.3; docs/rules.md#numeral-plural',
  *check(text) {
    for (const m of text.matchAll(PATTERN)) {
      const [whole, noun = '', stem = '', , ending] = m;
      if (NOT_PLURAL.test(stem) || APPROXIMATE.test(stem)) continue;
      if (DERIVED.test(stem) && !ROOT_WITH_LYK.test(stem)) continue;
      yield {
        start: m.index,
        end: m.index + whole.length,
        message: 'После числительного существительное стоит в единственном числе',
        // С падежом форма основы меняется, поэтому подсказываем только простой случай.
        ...(!ending && { suggestion: whole.slice(0, whole.length - noun.length) + stem }),
      };
    }
  },
};

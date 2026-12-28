import type { Rule } from '../types.ts';
import { CASE_ENDINGS } from '../tatar.ts';

const NUMERALS =
  'ике|өч|дүрт|биш|алты|җиде|сигез|тугыз|ун|егерме|утыз|кырык|илле|алтмыш|җитмеш|сиксән|туксан|йөз|мең';

// «5 һәм 6 чакырылышларның»: перечислены номера, предметов несколько. Проверяется после самого числа:
// перед ним lookbehind перечитывал бы каждый длинный ряд пробелов с каждой позиции.
const AFTER_NUMBER = '(?<!\\d[ \\u00A0]+(?:һәм|яки|я)[ \\u00A0]+\\d{1,3})';

// Формы принадлежности («өч уллары») не берём: там -лар может относиться к владельцу.
const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}\\p{M}-])(?:${NUMERALS}|(?<![:.,–—][ ]?)\\d{1,3}${AFTER_NUMBER})[ \\u00A0]+` +
    `((\\p{Script=Cyrillic}{2,})(лар|ләр|(?<=[мнң])(?:нар|нәр))(${CASE_ENDINGS})?)(?![\\p{L}\\p{M}])`,
  'giu',
);

/** Местоимения и слова, где «лар» входит в корень. */
const NOT_PLURAL = /^(?:дол|бо|шу|теге|монда|анда)$/iu;

/** «90 еллар», «30 яшьләр», «ун сәгатьләрдә» — приблизительное время и возраст. */
const APPROXIMATE = /^(?:ел|яшь|сәгать)$/iu;

/**
 * «Ике еллыклар» (двулетние растения): в мерах времени и возраста с -лык/-лек числительное входит в слово
 * и ничего не считает. Остальные слова на -лык/-лек («дәреслек», «сүзлек») проверяются как обычно.
 */
const MEASURE = /^(?:еллык|айлык|атналык|көнлек|сәгатьлек|минутлык|яшьлек)$/iu;

/**
 * «64 балалар бакчасы»: считают сады, а не детей. Признак изафета — сразу за существительным
 * стоит слово с принадлежностью 3-го лица, возможно с падежом: «бакчасы», «йортында», «төркемен».
 */
const NEXT_WORD = /[ \u00A0]+([\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*)/uy;
const POSSESSED = /[ые](?:н|ның|нең|на|нә|нда|ндә|ннан|ннән)?$/u;

/** Самые частые служебные слова и послелоги, которые кончаются так же: «биш кешеләр тарафыннан». */
const NOT_POSSESSED =
  /^(?:өчен|саен|генә|гына|кенә|кына|иде|инде|әле|тарафыннан|арасында|турында|янында|эчендә|дәвамында)$/u;

function isIzafet(text: string, at: number): boolean {
  NEXT_WORD.lastIndex = at;
  const next = NEXT_WORD.exec(text)?.[1]?.toLowerCase();
  return !!next && POSSESSED.test(next) && !NOT_POSSESSED.test(next);
}

export const numeralPlural: Rule = {
  id: 'numeral-plural',
  severity: 'warning',
  description: 'Множественное число после числительного',
  source: 'Сабиров Р. А. Самоучитель татарского языка, §3.3; docs/rules.md#numeral-plural',
  *check(text) {
    for (const m of text.matchAll(PATTERN)) {
      const [whole, noun = '', stem = '', , ending] = m;
      if (NOT_PLURAL.test(stem) || APPROXIMATE.test(stem)) continue;
      if (MEASURE.test(stem)) continue;
      // С падежом это уже не определение к следующему слову.
      if (!ending && isIzafet(text, m.index + whole.length)) continue;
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

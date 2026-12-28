import { FILLER } from '../mask.ts';
import type { Rule } from '../types.ts';

// Перенос строки пробелом не считается.
const SPACE = '[ \\t\\u00A0\\u2009\\u202F]';

// Начало строки с числом, перед ним только отступ, «>» и маркеры списка.
// Проверяется только после найденной точки: на каждой позиции строки это было бы квадратично.
const LINE_NUMBER = '^[ \\t]*(?:(?:>|[-*+]|\\d+[.)])[ \\t]*)*\\d+';

/**
 * Пробелы перед знаком. Слева — слово, «)» или «»», поэтому замаскированный код не подходит.
 * Справа — пробел, конец текста, кавычка, скобка или другой знак: «.NET», «,5», «!=» пропускаются.
 * Не трогаются многоточие («...», «. . .»), первая запятая из двух (кавычка «,,») и точка после
 * числа в начале строки: без пробела «2019 . Текст» станет в Markdown пунктом списка.
 * Точки с запятой здесь нет: в библиографическом описании она отбивается с двух сторон.
 */
const BEFORE_MARK = new RegExp(
  `(?<=[\\p{L}\\p{M}\\p{Nd})»])${SPACE}+` +
    `(?:\\.(?<!${LINE_NUMBER}${SPACE}+\\.)(?!${SPACE}*[.…])|,(?!,)|[!?])(?![^\\s»”",.;!?)—–])`,
  'gmu',
);

// Внутри скобок пробел убирается, только если по другую его сторону есть текст:
// так не трогаются пустые скобки, смайлики, остатки «(, )» и замаскированный код.
const AFTER_OPEN = new RegExp(`${SPACE}+(?=[^\\s),.:;=\\-—–―…${FILLER}])`, 'uy');
const TEXT_END = new RegExp(`[^\\s(,:;=\\-—–―${FILLER}]`, 'u');
const BLANK = new RegExp(SPACE);
// Что стоит перед первой скобкой смайлика: «:(», «:-)», «;)», «=(».
const EYES = /[:;=]-?$/;

/** Пробелы внутри парных скобок одной строки. Скобки смайликов пар не образуют, остальные без пары — это «а )» или обрыв. */
function* insideParentheses(text: string): Iterable<[start: number, end: number, suggestion: string]> {
  const open: number[] = [];
  // Последняя скобка смайлика: такая же сразу за ней («:((», «:-)))») — тоже его часть.
  let smiley = -2;
  for (const { 0: mark, index } of text.matchAll(/[()\n]/g)) {
    if (mark === '\n') open.length = 0;
    else if ((smiley === index - 1 && text[smiley] === mark) || EYES.test(text.slice(Math.max(0, index - 2), index))) {
      smiley = index;
    }
    else if (mark === '(') open.push(index);
    else {
      const start = open.pop();
      if (start === undefined) continue;
      AFTER_OPEN.lastIndex = start + 1;
      if (AFTER_OPEN.test(text)) yield [start, AFTER_OPEN.lastIndex, '('];
      let from = index;
      while (BLANK.test(text[from - 1]!)) from--;
      if (from < index && TEXT_END.test(text[from - 1]!)) yield [from, index + 1, ')'];
    }
  }
}

export const punctuationSpacing: Rule = {
  id: 'punctuation-spacing',
  severity: 'error',
  description: 'Лишний пробел перед знаком препинания или внутри скобок',
  source: 'Общее правило набора: знак не отбивается от слова слева, скобки — от текста внутри; docs/rules.md#punctuation-spacing',
  *check(text) {
    for (const m of text.matchAll(BEFORE_MARK)) {
      yield {
        start: m.index,
        end: m.index + m[0].length,
        message: 'Перед знаком препинания пробел не ставится',
        suggestion: m[0].at(-1)!,
        fixable: true,
      };
    }
    for (const [start, end, suggestion] of insideParentheses(text)) {
      yield { start, end, message: 'Внутри скобок пробел не ставится', suggestion, fixable: true };
    }
  },
};

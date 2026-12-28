import { FILLER } from '../mask.ts';
import type { Rule } from '../types.ts';

// Перенос строки пробелом не считается.
const SPACE = '[ \\t\\u00A0\\u2009\\u202F]';

// Закрывающая кавычка: «Мин бит— » — оборванная реплика. Прямые и “ перед словом — открывающие.
const CLOSING = `(?:[»”’]|["'“‘](?![\\p{L}\\p{N}]))`;

// Слово из двух и более букв; комбинируемые знаки буквами не считаются.
const HAS_WORD = /(?:\p{L}\p{M}*){2}/u;
// Римская нумерация пункта («ii)») словом не считается.
const ROMAN_MARKER = /^\s*[ivxl]+[.)]/iu;

/** Где в строке кончается первое слово; Infinity, если слов нет. */
function firstWordEnd(line: string): number {
  const marker = ROMAN_MARKER.exec(line)?.[0].length ?? 0;
  const word = HAS_WORD.exec(line.slice(marker));
  return word ? marker + word.index + word[0].length : Infinity;
}

/** Что добавить и где искать. Уже стоящий пробел не трогается, поэтому двойных не бывает. */
const PATTERNS: [suggestion: string, pattern: RegExp][] = [
  [' — ', /(?<=\p{Script=Cyrillic})—(?=\p{Script=Cyrillic})/gu],
  // «сүз)— сүз». Цифра по другую сторону пробела — не наш случай.
  [' —', new RegExp(`(?<=[\\p{Script=Cyrillic}\\p{M})»])—(?=${SPACE}+(?!${CLOSING})[^\\s\\p{Nd}—])`, 'gu')],
  // «сүз —сүз». Перед пробелом нужен текст: не начало строки или пункта списка и не конец предложения.
  // Оглядка назад стоит после «—»: перед ним она проверялась бы в каждой позиции ряда пробелов.
  ['— ', new RegExp(`—(?<=[^\\s\\p{Nd}.,:;!?…|>#*+•–—${FILLER}-]${SPACE}+—)(?=[\\p{Script=Cyrillic}(«])`, 'gu')],
];

export const dashSpacing: Rule = {
  id: 'dash-spacing',
  severity: 'error',
  description: 'Длинное тире без пробела с одной или обеих сторон',
  source: 'Подсчёт по семи учебникам: 12 402 тире с пробелами против 1 без них; docs/rules.md#dash-spacing',
  *check(text) {
    for (const [suggestion, pattern] of PATTERNS) {
      // Строка разбирается один раз, сколько бы тире в ней ни было.
      let lineEnd = -1;
      let wordEnd = Infinity;
      for (const m of text.matchAll(pattern)) {
        // Тире с одним пробелом без слова перед ним в строке — начало строки или пункта списка.
        if (suggestion !== ' — ') {
          if (m.index > lineEnd) {
            const lineStart = text.lastIndexOf('\n', m.index - 1) + 1;
            const newline = text.indexOf('\n', m.index);
            lineEnd = newline < 0 ? text.length : newline;
            wordEnd = lineStart + firstWordEnd(text.slice(lineStart, lineEnd));
          }
          if (m.index < wordEnd) continue;
        }
        yield {
          start: m.index,
          end: m.index + 1,
          message: 'Тире между словами отделяется пробелами',
          suggestion,
          fixable: true,
        };
      }
    }
  },
};

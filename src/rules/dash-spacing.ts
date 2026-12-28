import { FILLER } from '../mask.ts';
import type { Rule } from '../types.ts';

// Перенос строки пробелом не считается.
const SPACE = '[ \\t\\u00A0\\u2009\\u202F]';

/** Что добавить и где искать. Уже стоящий пробел не трогается, поэтому двойных не бывает. */
const PATTERNS: [suggestion: string, pattern: RegExp][] = [
  [' — ', /(?<=\p{Script=Cyrillic})—(?=\p{Script=Cyrillic})/gu],
  // «сүз)— сүз». Цифра по другую сторону пробела — не наш случай.
  [' —', new RegExp(`(?<=[\\p{Script=Cyrillic}\\p{M})»])—(?=${SPACE}+[^\\s\\p{Nd}—])`, 'gu')],
  // «сүз —сүз». Перед пробелом нужен текст: не начало строки или пункта списка и не конец предложения.
  ['— ', new RegExp(`(?<=[^\\s\\p{Nd}.,:;!?…|>#*+•–—${FILLER}-]${SPACE}+)—(?=[\\p{Script=Cyrillic}(«])`, 'gu')],
];

export const dashSpacing: Rule = {
  id: 'dash-spacing',
  severity: 'error',
  description: 'Длинное тире без пробела с одной или обеих сторон',
  source: 'Подсчёт по семи учебникам: 12 402 тире с пробелами против 1 без них; docs/rules.md#dash-spacing',
  *check(text) {
    for (const [suggestion, pattern] of PATTERNS) {
      for (const m of text.matchAll(pattern)) {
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

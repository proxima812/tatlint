import { HAS_WORD, ROMAN_MARKER } from '../tatar.ts';
import type { Rule } from '../types.ts';

// Оглядка назад стоит после « - », чтобы не проверяться в каждой позиции строки.
const SPACED_HYPHEN = / - (?<=(?:\p{Script=Cyrillic}\p{M}*|[)»]) - )(?=[\p{Script=Cyrillic}(«])/gu;

/** По одной букве с обеих сторон («а - б») — обозначения, а не слова. */
const LETTERS = /(?<=(?<![\p{L}\p{M}])\p{L}\p{M}*) - \p{L}\p{M}*(?![\p{L}\p{M}])/uy;

export const hyphenDash: Rule = {
  id: 'hyphen-dash',
  severity: 'warning',
  description: 'Дефис с пробелами между словами',
  source: 'Подсчёт по семи учебникам: между частями предложения стоит тире; docs/rules.md#hyphen-dash',
  *check(text) {
    for (const { 0: line, index: lineStart } of text.matchAll(/[^\n]+/g)) {
      // «|» — строка таблицы.
      if (!line.includes(' - ') || line.includes('|')) continue;
      // До первого слова в строке дефис считается маркером списка: «1) - эш», «а) - эш».
      const word = HAS_WORD.exec(line.replace(ROMAN_MARKER, (m) => ' '.repeat(m.length)));
      if (!word) continue;
      for (const m of line.matchAll(SPACED_HYPHEN)) {
        LETTERS.lastIndex = m.index;
        if (m.index < word.index || LETTERS.test(line)) continue;
        const start = lineStart + m.index + 1;
        yield {
          start,
          end: start + 1,
          message: 'Дефис с пробелами: между частями предложения ставится тире, в парных словах и диапазонах — дефис без пробелов',
        };
      }
    }
  },
};

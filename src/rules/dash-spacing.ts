import type { Rule } from '../types.ts';

export const dashSpacing: Rule = {
  id: 'dash-spacing',
  severity: 'error',
  description: 'Длинное тире между словами без пробелов',
  source: 'Подсчёт по семи учебникам: 12 402 тире с пробелами против 1 без них; docs/rules.md#dash-spacing',
  *check(text) {
    for (const m of text.matchAll(/(?<=\p{Script=Cyrillic})—(?=\p{Script=Cyrillic})/gu)) {
      yield {
        start: m.index,
        end: m.index + 1,
        message: 'Тире между словами отделяется пробелами',
        suggestion: ' — ',
        fixable: true,
      };
    }
  },
};

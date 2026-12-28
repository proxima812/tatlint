import type { Rule } from '../types.ts';
import { WORD } from '../tatar.ts';

const FOREIGN = /[ҡҙҫғқұіҠҘҪҒҚҰІ]/g;

export const foreignLetters: Rule = {
  id: 'foreign-letters',
  severity: 'warning',
  description: 'Буквы башкирского или казахского алфавита',
  source: 'Татарский кириллический алфавит; docs/rules.md#foreign-letters',
  *check(text) {
    for (const m of text.matchAll(WORD)) {
      const bad = m[0].match(FOREIGN);
      if (!bad) continue;
      yield {
        start: m.index,
        end: m.index + m[0].length,
        message: `Этих букв нет в татарском алфавите: ${[...new Set(bad)].join(', ')}`,
      };
    }
  },
};

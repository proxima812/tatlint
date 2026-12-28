import type { Rule } from '../types.ts';

const PAIRS = /(?<![\p{L}\p{N}])"([^"\n]*)"|“([^“”\n]*)”/gu;

/** Внутри «ёлочек» допустимы кавычки другого рисунка. */
function insideGuillemets(text: string, at: number): boolean {
  const line = text.slice(text.lastIndexOf('\n', at - 1) + 1, at);
  return line.lastIndexOf('«') > line.lastIndexOf('»');
}

export const quotes: Rule = {
  id: 'quotes',
  severity: 'error',
  description: 'Прямые или английские кавычки вместо «ёлочек»',
  source: 'Подсчёт по семи учебникам: все кавычки — «ёлочки»; docs/rules.md#quotes',
  *check(text) {
    for (const m of text.matchAll(PAIRS)) {
      const inner = m[1] ?? m[2] ?? '';
      if (!/\p{Script=Cyrillic}/u.test(inner) || inner !== inner.trim()) continue;
      if (insideGuillemets(text, m.index)) continue;
      yield {
        start: m.index,
        end: m.index + m[0].length,
        message: 'В татарском тексте ставятся кавычки «ёлочки»',
        suggestion: `«${inner}»`,
        fixable: true,
      };
    }
  },
};

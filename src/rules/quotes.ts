import type { Rule } from '../types.ts';

const PAIRS = /(?<![\p{L}\p{N}])"([^"\n]*)"|“([^“”\n]*)”/gu;

/**
 * Внутри «ёлочек» допустимы кавычки другого рисунка. Спрашивать нужно по возрастанию позиций:
 * тогда весь текст просматривается один раз.
 */
function guillemets(text: string): (at: number) => boolean {
  const marks = text.matchAll(/[«»\n]/g);
  let mark = marks.next();
  let open = false;
  return (at) => {
    for (; !mark.done && mark.value.index < at; mark = marks.next()) open = mark.value[0] === '«';
    return open;
  };
}

export const quotes: Rule = {
  id: 'quotes',
  severity: 'error',
  description: 'Прямые или английские кавычки вместо «ёлочек»',
  source: 'Подсчёт по семи учебникам: все кавычки — «ёлочки»; docs/rules.md#quotes',
  *check(text) {
    const insideGuillemets = guillemets(text);
    for (const m of text.matchAll(PAIRS)) {
      const inner = m[1] ?? m[2] ?? '';
      if (!/\p{Script=Cyrillic}/u.test(inner) || inner !== inner.trim()) continue;
      if (insideGuillemets(m.index)) continue;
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

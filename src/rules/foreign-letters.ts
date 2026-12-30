import type { Rule } from '../types.ts';
import { WORD } from '../tatar.ts';

const FOREIGN = /[ҡҙҫғқұіҠҘҪҒҚҰІ]/g;

/** Пометы языков, в алфавите которых есть эти буквы: сокращения с точкой и полные формы. */
const OWN =
  '(?:баш|башк|каз|казакъ|казах|кырг|уйг|үзб|таҗ|каракалп|чув|чуаш|укр|бел)\\.' +
  '|(?:башкортча|казакъча|казахча|кыргызча|уйгурча|үзбәкчә|таҗикча|каракалпакча|чуашча|украинча|белорусча)';

/** Пометы других языков: на них цитата заканчивается. */
const OTHER =
  '(?:тат|татар|рус|ингл|алм|нем|фр|франц|исп|гар|гарәп|фарс|төр|лат|грек|кыт|яп|ит|пол|чеш|мар|удм|морд)\\.' +
  '|(?:татарча|русча|инглизчә|алманча|французча|гарәпчә|фарсыча|төрекчә|латинча)';

const TOKEN = new RegExp(
  `[()\\n]|(?<![\\p{L}\\p{M}])(?:(?<own>${OWN})|${OTHER})(?![\\p{L}\\p{M}])`,
  'giu',
);

/** Отдельная помета, «(чув.)», или конец строки. */
const LABEL = new RegExp(`\\n|\\([ \\u00A0]*(?:(?<own>${OWN})|${OTHER})[ \\u00A0]*\\)`, 'giu');

/** После пометы до конца строки только пробелы и точка. */
const LINE_END = /[ \t\u00A0\r]*(?:\.[ \t\u00A0\r]*)?(?![^\n])/y;

/**
 * Записи библиографии: «Ҫӗнӗ Вӑхӑт. — 144 с. (чув.)». Помета в конце строки относится к тексту перед ней —
 * от начала строки или от предыдущей отдельной пометы. Один проход по тексту.
 */
function labelledEntries(text: string): [start: number, end: number][] {
  const found: [number, number][] = [];
  let from = 0;
  for (const m of text.matchAll(LABEL)) {
    const end = m.index + m[0].length;
    if (m.groups?.['own']) {
      LINE_END.lastIndex = end;
      if (LINE_END.test(text)) found.push([from, m.index]);
    }
    from = end;
  }
  return found;
}

/** Помета открывает часть скобок: перед ней «(», «,» или «;». Иначе это обычное слово («баш.»). */
function startsPart(text: string, at: number): boolean {
  let i = at - 1;
  while (text[i] === ' ' || text[i] === '\u00A0') i--;
  return /[(,;]/.test(text[i] ?? '');
}

/**
 * Цитаты в скобках после пометы языка: «(рус. Уфа, баш. Өфө)». Скобки должны закрыться в той же строке.
 * Один проход по тексту.
 */
function quotations(text: string): [start: number, end: number][] {
  const found: [number, number][] = [];
  // Для каждой открытой скобки — промежутки её цитат; у последнего конец может быть ещё не известен.
  const open: { ranges: [number, number][]; from?: number }[] = [];
  for (const m of text.matchAll(TOKEN)) {
    if (m[0] === '\n') open.length = 0;
    else if (m[0] === '(') open.push({ ranges: [] });
    const frame = open.at(-1);
    if (!frame || m[0] === '(' || !(m[0] === ')' || startsPart(text, m.index))) continue;
    if (m[0] !== ')' && m.groups?.['own']) {
      frame.from ??= m.index;
      continue;
    }
    if (frame.from !== undefined) frame.ranges.push([frame.from, m.index]);
    delete frame.from;
    if (m[0] === ')') {
      for (const range of frame.ranges) found.push(range);
      open.pop();
    }
  }
  return found;
}

export const foreignLetters: Rule = {
  id: 'foreign-letters',
  severity: 'warning',
  description: 'Буквы башкирского или казахского алфавита',
  source: 'Татарский кириллический алфавит; docs/rules.md#foreign-letters',
  *check(text) {
    const quoted = [...quotations(text), ...labelledEntries(text)].sort((a, b) => a[0] - b[0]);
    let next = 0;
    let quotedUntil = 0;
    for (const m of text.matchAll(WORD)) {
      const bad = m[0].match(FOREIGN);
      if (!bad) continue;
      for (let r = quoted[next]; r && r[0] <= m.index; r = quoted[++next]) {
        quotedUntil = Math.max(quotedUntil, r[1]);
      }
      if (m.index < quotedUntil) continue;
      yield {
        start: m.index,
        end: m.index + m[0].length,
        message: `Этих букв нет в татарском алфавите: ${[...new Set(bad)].join(', ')}`,
      };
    }
  },
};

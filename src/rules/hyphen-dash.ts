import { HAS_WORD, ROMAN_MARKER } from '../tatar.ts';
import type { Rule } from '../types.ts';

// Оглядка назад стоит после « - », чтобы не проверяться в каждой позиции строки.
const SPACED_HYPHEN = / - (?<=(?:\p{Script=Cyrillic}\p{M}*|[)»]) - )(?=[\p{Script=Cyrillic}(«])/gu;

const UNITS = 'бер|ике|өч|дүрт|биш|алты|җиде|сигез|тугыз';
const TENS = 'ун|егерме|утыз|кырык|илле|алтмыш|җитмеш|сиксән|туксан';
const NUMERAL = new RegExp(
  `^(?:(?:${TENS})(?:${UNITS})?|${UNITS}|йөз|мең|миллион)(?:енче|ынчы|нче|нчы)?$`,
  'u',
);
const MONTH = /^(?:гыйнвар|февраль|март|апрель|май|июнь|июль|август|сентябрь|октябрь|ноябрь|декабрь)/u;
const DIRECTION = /^(?:төньяк|көньяк|көнчыгыш|көнбатыш)/u;

/** Частые парные слова: первая часть целиком, вторая может быть с аффиксами. */
const PAIRS = [
  'ата ана', 'әти әни', 'әби бабай', 'хатын кыз', 'ир ат', 'ир егет', 'бала чага', 'туган тумача',
  'дус иш', 'гореф гадәт', 'явым төшем', 'вым төшем', 'азык төлек', 'кием салым', 'савыт саба',
  'җиләк җимеш', 'яшелчә җимеш', 'мал туар', 'кош корт', 'аш су', 'көн төн', 'әйләнә тирә',
  'тирә юнь', 'тирә як', 'ирә як', 'урман дала', 'әз мәз', 'аз маз', 'үз үз', 'турыдан туры',
].map((pair) => pair.split(' ') as [string, string]);

/** «ике - өч», «ата - ана»: верная замена там — дефис без пробелов или иной знак, а не тире. */
function isPairOrRange(left: string, right: string): boolean {
  return (
    left === right && left !== '' ||
    [NUMERAL, MONTH, DIRECTION].some((kind) => kind.test(left) && kind.test(right)) ||
    PAIRS.some(([first, second]) => left === first && right.startsWith(second))
  );
}

/** Слова вплотную к « - ». Длина просмотра ограничена, поэтому строка любой длины идёт за один проход. */
function neighbours(line: string, at: number): [string, string] {
  const left = /[\p{L}\p{M}]*$/u.exec(line.slice(Math.max(0, at - 30), at))?.[0] ?? '';
  const right = /^[\p{L}\p{M}]*/u.exec(line.slice(at + 3, at + 33))?.[0] ?? '';
  return [left.toLowerCase(), right.toLowerCase()];
}

export const hyphenDash: Rule = {
  id: 'hyphen-dash',
  severity: 'warning',
  description: 'Дефис с пробелами вместо тире',
  source: 'Подсчёт по семи учебникам: между частями предложения стоит тире; docs/rules.md#hyphen-dash',
  *check(text) {
    for (const { 0: line, index: lineStart } of text.matchAll(/[^\n]+/g)) {
      // «|» — строка таблицы.
      if (!line.includes(' - ') || line.includes('|')) continue;
      // До первого слова в строке дефис считается маркером списка: «1) - эш», «а) - эш».
      const word = HAS_WORD.exec(line.replace(ROMAN_MARKER, (m) => ' '.repeat(m.length)));
      if (!word) continue;
      for (const m of line.matchAll(SPACED_HYPHEN)) {
        if (m.index < word.index || isPairOrRange(...neighbours(line, m.index))) continue;
        const start = lineStart + m.index + 1;
        yield { start, end: start + 1, message: 'Между словами ставится тире, а не дефис', suggestion: '—' };
      }
    }
  },
};

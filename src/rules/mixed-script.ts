import type { Rule } from '../types.ts';
import { WORD } from '../tatar.ts';

// «H» намеренно нет: заглавная может означать и «Н», и «Һ».
const LOOKALIKES: Record<string, string> = {
  a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', h: 'һ', ə: 'ә',
  A: 'А', B: 'В', C: 'С', E: 'Е', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', Ə: 'Ә',
};

const LATIN = /\p{Script=Latin}/u;
const CYRILLIC = /\p{Script=Cyrillic}/u;

/** «SMSлар», «WhatsAppта», «Xнчы»: латинское слово с татарским аффиксом написано верно. */
function isLatinWordWithAffix(word: string): boolean {
  const parts = /^(\p{Script=Latin}+)(\p{Script=Cyrillic}+)$/u.exec(word);
  if (!parts) return false;
  const [, latin = '', affix = ''] = parts;
  if (/[əƏ]/.test(latin)) return false;
  return latin.length >= 2 || (/^[IVXLCDM]$/.test(latin) && /^нч[ые]/.test(affix));
}

export const mixedScript: Rule = {
  id: 'mixed-script',
  severity: 'error',
  description: 'Латинские буквы внутри кириллического слова',
  source: 'Татарский кириллический алфавит; docs/rules.md#mixed-script',
  *check(text) {
    for (const m of text.matchAll(WORD)) {
      const word = m[0];
      if (!LATIN.test(word) || !CYRILLIC.test(word) || isLatinWordWithAffix(word)) continue;
      const letters = [...word];
      const known = letters.every((ch) => !LATIN.test(ch) || ch in LOOKALIKES);
      const bad = [...new Set(letters.filter((ch) => LATIN.test(ch)))].join(', ');
      yield {
        start: m.index,
        end: m.index + word.length,
        message: `Латинские буквы в кириллическом слове: ${bad}`,
        ...(known && { suggestion: letters.map((ch) => LOOKALIKES[ch] ?? ch).join(''), fixable: true }),
      };
    }
  },
};

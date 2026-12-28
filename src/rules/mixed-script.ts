import type { Rule } from '../types.ts';
import { WORD } from '../tatar.ts';

// «H» намеренно нет: заглавная может означать и «Н», и «Һ».
const LOOKALIKES: Record<string, string> = {
  a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', h: 'һ', ə: 'ә',
  A: 'А', B: 'В', C: 'С', E: 'Е', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', Ə: 'Ә',
};

// Латиница и малые капители из «Фонетических расширений», среди них кириллическая «ᴫ» и греческая «ᴦ».
const FOREIGN = /[\p{Script=Latin}\u1D00-\u1D2B]/u;
// Буквы транскрипции латинскими словами не пишутся: «Cʙᴎт» — не слово с аффиксом.
const PHONETIC = /[Ə\u0250-\u02AF\u1D00-\u1D2B]/u;
/** Только русский и татарский алфавит. */
const ALPHABET = /^[а-яА-ЯёЁәӘөӨүҮҗҖңҢһҺ]+$/u;
// Знак ударения после гласной (в NFD между «е» и ударением может стоять диерезис «ё»).
const STRESS = /(?<=[аеиоуыэюяәөү]\u0308?)[\u0300\u0301]/giu;
const CYRILLIC = /\p{Script=Cyrillic}/u;

/** Ударение не считается; «й» и «ё» из буквы и знака собираются, прочие знаки дают чужую букву. */
function isAlphabetic(word: string): boolean {
  return ALPHABET.test(word.normalize('NFD').replace(STRESS, '').normalize('NFC'));
}

/** «SMSлар», «WhatsAppта», «Xнчы»: латинское слово с татарским аффиксом написано верно. */
function isLatinWordWithAffix(word: string): boolean {
  if (PHONETIC.test(word)) return false;
  // NFC: «й» и «ё» из буквы и знака — обычные буквы аффикса.
  const parts = /^(\p{Script=Latin}+)(\p{Script=Cyrillic}+)$/u.exec(word.normalize('NFC'));
  if (!parts) return false;
  const [, latin = '', affix = ''] = parts;
  return latin.length >= 2 || (/^[IVXLCDM]$/.test(latin) && /^нч[ые]/.test(affix));
}

export const mixedScript: Rule = {
  id: 'mixed-script',
  severity: 'error',
  description: 'Латинские и другие чужие буквы внутри кириллического слова',
  source: 'Татарский кириллический алфавит; docs/rules.md#mixed-script',
  *check(text) {
    for (const m of text.matchAll(WORD)) {
      const word = m[0];
      if (!FOREIGN.test(word) || !CYRILLIC.test(word) || isLatinWordWithAffix(word)) continue;
      const letters = [...word];
      const replaced = letters.map((ch) => LOOKALIKES[ch] ?? ch).join('');
      // Частичная замена спрятала бы ошибку, поэтому предлагается только полная.
      const complete = isAlphabetic(replaced);
      const bad = [...new Set(letters.filter((ch) => FOREIGN.test(ch)))].join(', ');
      yield {
        start: m.index,
        end: m.index + word.length,
        message: `Чужие буквы в кириллическом слове: ${bad}`,
        ...(complete && { suggestion: replaced, fixable: true }),
      };
    }
  },
};

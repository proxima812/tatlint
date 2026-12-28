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
// В чувашских текстах «ă ĕ ç ÿ» часто набирают латинскими знаками, это обычное письмо.
const CHUVASH = /^[ăĕçÿĂĔÇŸ]$/u;
/** Латинские цифры и похожие на них кириллические «Х», «С», «М», дальше строчный аффикс. */
const ROMAN_WORD = /^([IVXLCDMХСМ]+)((?:[а-яёәөүҗңһ]\p{M}*)*)$/u;
const ROMAN_NUMBER = /^M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;

/** NFC: чувашская буква, записанная буквой со знаком, — та же буква. */
function isChuvash(word: string): boolean {
  return [...word.normalize('NFC')].every((ch) => !FOREIGN.test(ch) || CHUVASH.test(ch));
}

/** «ХVIII», «ХVIнчы»: римское число с кириллическими буквами; аффикс не меняется. */
function fixRoman(word: string): string | undefined {
  const [, head = '', affix = ''] = ROMAN_WORD.exec(word) ?? [];
  // «Х», «С», «М» есть в обоих алфавитах («МСХ», «ХС»): без латинской «I» или «V»
  // числом считаются только одни «Х».
  if (!CYRILLIC.test(head) || !/[IV]|^[XХ]+$/.test(head)) return undefined;
  const latin = head.replaceAll('Х', 'X').replaceAll('С', 'C').replaceAll('М', 'M');
  return ROMAN_NUMBER.test(latin) ? latin + affix : undefined;
}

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
      if (!FOREIGN.test(word) || !CYRILLIC.test(word) || isChuvash(word)) continue;
      // Раньше проверки аффикса: в «XIХ» кириллическая «Х» — не аффикс.
      const roman = fixRoman(word);
      if (roman === undefined && isLatinWordWithAffix(word)) continue;
      const letters = [...word];
      const replaced = roman ?? letters.map((ch) => LOOKALIKES[ch] ?? ch).join('');
      // Частичная замена спрятала бы ошибку, поэтому предлагается только полная.
      const complete = roman !== undefined || isAlphabetic(replaced);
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

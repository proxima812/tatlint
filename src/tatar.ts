/** Падежные окончания после аффикса множественного числа. */
export const CASE_ENDINGS = 'ны|не|ның|нең|га|гә|да|дә|дан|дән';

/** Окончания принадлежности и падежа после них. */
export const POSSESSIVE_ENDINGS =
  'ы|е|ым|ем|ың|ең|ыбыз|ебез|ыгыз|егез|ын|ен|ының|енең|ына|енә|ында|ендә|ыннан|еннән';

/** Слово из двух и более букв; комбинируемые знаки буквами не считаются. */
export const HAS_WORD = /(?:\p{L}\p{M}*){2}/u;

/** Римская нумерация пункта («ii)») в начале строки: словом не считается. */
export const ROMAN_MARKER = /^\s*[ivxl]+[.)]/iu;

/** Слово целиком: буквы любой письменности с комбинируемыми знаками. */
export const WORD = /[\p{L}\p{M}]+/gu;

const TO_FRONT: Record<string, string> = { а: 'ә', ы: 'е' };
const TO_BACK: Record<string, string> = { ә: 'а', е: 'ы' };

/** Переводит гласные аффикса в нужный ряд, сохраняя регистр. */
export function toHarmony(affix: string, harmony: 'front' | 'back'): string {
  const map = harmony === 'front' ? TO_FRONT : TO_BACK;
  return [...affix]
    .map((ch) => {
      const swapped = map[ch.toLowerCase()];
      return swapped ? (ch === ch.toLowerCase() ? swapped : swapped.toUpperCase()) : ch;
    })
    .join('');
}

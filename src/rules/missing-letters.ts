import type { Rule } from '../types.ts';

// Только формы, которых нет ни в татарском, ни в русском: общего признака нет («мэр», «вэнь» верны).
const WORDS = new Map(Object.entries({
  белэн: 'белән', куп: 'күп', иту: 'итү', килэ: 'килә', биру: 'бирү', идарэ: 'идарә', елнын: 'елның',
  хэм: 'һәм', тугел: 'түгел', очен: 'өчен', кирэк: 'кирәк', хэзер: 'хәзер', генэ: 'генә',
  узенен: 'үзенең', безнен: 'безнең', бугенге: 'бүгенге', сонгы: 'соңгы', мэктэп: 'мәктәп',
  тоньяк: 'төньяк', кончыгыш: 'көнчыгыш', шэхэр: 'шәһәр', бутэн: 'бүтән', нэрсэ: 'нәрсә',
  тубэн: 'түбән', хэтта: 'хәтта', лэкин: 'ләкин',
}));

// Только слово целиком и только строчными: имена и сокращения («Биру», «ИТЭ») не трогаем.
// Мягкий перенос и неразрывный дефис тоже продолжают слово.
const EDGE = '[\\p{L}\\p{M}\\p{N}\\u00AD\\u2010\\u2011-]';
const PATTERN = new RegExp(`(?<!${EDGE})(?:${[...WORDS.keys()].join('|')})(?!${EDGE})`, 'gu');

export const missingLetters: Rule = {
  id: 'missing-letters',
  severity: 'warning',
  description: 'Частые слова, набранные без татарских букв',
  source: 'Татарский кириллический алфавит; docs/rules.md#missing-letters',
  *check(text) {
    for (const m of text.matchAll(PATTERN)) {
      const suggestion = WORDS.get(m[0]);
      if (suggestion === undefined) continue;
      yield {
        start: m.index,
        end: m.index + m[0].length,
        message: 'Слово набрано без татарских букв',
        suggestion,
      };
    }
  },
};

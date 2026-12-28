import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fix, lint } from '../src/index.ts';

/** [правило, текст, ожидаемая замена или null, если замены нет] */
const invalid: [string, string, string | null][] = [
  ['mixed-script', 'бу һəм теге', 'һәм'],
  ['mixed-script', 'hикәя', 'һикәя'],
  ['mixed-script', 'ясаячаklar', null],
  ['mixed-script', 'Hикәя', null],
  // Замена предлагается только целиком: все буквы после неё должны быть из алфавита.
  ['mixed-script', 'Беpᴫеᴦе', null],
  ['mixed-script', 'ҡapa', null],
  // Чужие буквы находятся и без обычной латиницы.
  ['mixed-script', 'Берᴫеге', null],
  ['mixed-script', 'ᴦаилә', null],
  ['mixed-script', 'Җɵмһүрият', null],
  ['mixed-script', 'Сᴏʙет', null],
  ['mixed-script', 'Cʙᴎт', null],
  // Знак ударения не мешает автозамене.
  ['mixed-script', 'hава\u0301', 'һава\u0301'],
  ['mixed-script', 'hава\u0300', 'һава\u0300'],
  // Другие знаки меняют букву: «кӓләм», «сӧз», «бас̧ма» — не татарские слова.
  ['mixed-script', 'кa\u0308ләм', null],
  ['mixed-script', 'сo\u0308з', null],
  ['mixed-script', 'бac\u0327ма', null],
  // «й» и «ё» из буквы и знака — обычные буквы, в том числе под ударением.
  ['mixed-script', 'hи\u0306', 'һи\u0306'],
  ['mixed-script', 'бе\u0308pе\u0308\u0301за', 'бе\u0308ре\u0308\u0301за'],
  ['foreign-letters', 'термостағы', null],
  ['dash-spacing', 'Казан—башкала', ' — '],
  ['quotes', 'Ул "Идел" журналын укый', '«Идел»'],
  ['quotes', '“Идел”дә басылган', '«Идел»'],
  ['numeral-plural', 'Өстәлдә биш китаплар ята', 'биш китап'],
  ['numeral-plural', 'Анда 12 кешеләргә урын бар', null],
  // Из слов на -лык/-лек пропускаются только меры времени и возраста.
  ['numeral-plural', 'ун дәреслекләр', 'ун дәреслек'],
  ['numeral-plural', 'өч сүзлекләр', 'өч сүзлек'],
  ['numeral-plural', 'биш сөлекләр', 'биш сөлек'],
  ['vowel-harmony', 'китапләр', 'китаплар'],
  ['vowel-harmony', 'өйлардан', 'өйләрдән'],
  ['vowel-harmony', 'көннарны', 'көннәрне'],
  ['vowel-harmony', 'депутатләр', 'депутатлар'],
  ['vowel-harmony', 'урманнәр', 'урманнар'],
  // Исключение — только «фирка», а не все основы на -ка и не все арабские заимствования.
  ['vowel-harmony', 'вакыйгаләр', 'вакыйгалар'],
];

for (const [rule, text, suggestion] of invalid) {
  test(`${rule} находит: ${text}`, () => {
    const found = lint(text, { only: [rule] });
    assert.equal(found.length, 1);
    assert.equal(found[0]?.suggestion ?? null, suggestion);
  });
}

const valid: [string, string][] = [
  ['mixed-script', 'SMSлар, WhatsAppта, XXнче, Xнчы, IT-компания'],
  ['mixed-script', 'Башка\u0301н, термостағы, қазақ'],
  ['mixed-script', 'SMSлаи\u0306, WhatsAppе\u0308'],
  ['mixed-script', 'об\u02BCєкт, її, Ђорђе, Љубав, Чӑваш, Ҫӗрпӳ'],
  ['dash-spacing', 'Мәскәү — Россиянең башкаласы, хатын-кыз'],
  ['quotes', '«Идел» журналы, 5" экран, "Hello" сүзе'],
  ['quotes', '«Ул “Идел” журналын укый»'],
  ['numeral-plural', 'биш китап, йөз доллар, мең долларга, 90 елларда, ун сәгатьләрдә'],
  ['numeral-plural', '10:00–19:00 арасында, аларның өч уллары'],
  ['numeral-plural', 'ике еллыкларга, бер еллыклар, ике еллыклар, 2 еллыклар'],
  ['numeral-plural', 'биш еллыкларны, өч айлыклар, ике көнлекләр, ике атналыклар'],
  ['numeral-plural', 'ун сәгатьлекләр, биш минутлыклар, ун яшьлекләр, ИКЕ ЕЛЛЫКЛАР'],
  ['vowel-harmony', 'китаплар, өйләр, көннәр, урманнар, балаларыбыз'],
  ['vowel-harmony', 'университетлар, рольләр, сәгатьләр, дөньялар, шигырьләр, доллар, алар'],
  ['vowel-harmony', 'сәяси фиркаләр, Фиркаләре, фиркаләрнең, фиркаләрендә, ФИРКАЛӘРГӘ, фиркалар'],
];

for (const [rule, text] of valid) {
  test(`${rule} пропускает: ${text}`, () => {
    assert.deepEqual(lint(text, { only: [rule] }), []);
  });
}

test('markdown: код, ссылки и front matter не проверяются', () => {
  const text = '---\ntitle: "Идел"\n---\n\n`"Идел"` [сүз](/"Идел")\n\n```\n"Идел"\n```\n\n<a title="Идел">сүз</a>\n';
  assert.deepEqual(lint(text, { format: 'markdown' }), []);
});

test('позиция считается по строкам исходного текста', () => {
  const [f] = lint('беренче\nбу китапләр');
  assert.deepEqual([f?.line, f?.column, f?.text], [2, 4, 'китапләр']);
});

test('fix применяет только безопасные замены и повторный запуск ничего не меняет', () => {
  const once = fix('Ул "һəм"—дигән китапләр');
  assert.equal(once, 'Ул «һәм»—дигән китапләр');
  assert.equal(fix(once), once);
});

test('неизвестное правило — ошибка', () => {
  assert.throws(() => lint('', { only: ['nope'] }), /nope/);
});

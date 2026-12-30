import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fix, lint } from '../src/index.ts';
import { mask } from '../src/mask.ts';

/** [правило, текст, ожидаемая замена или null, если замены нет] */
const invalid: [string, string, string | null][] = [
  ['numeral-suffix', '1945га хәтле', '1945гә'],
  ['numeral-suffix', '1945-нчы', '1945-нче'],
  ['numeral-suffix', '1945\u2011нчы', '1945\u2011нче'],
  ['numeral-suffix', '1945 нчы', '1945 нче'],
  ['numeral-suffix', '1945\u00A0нчы', '1945\u00A0нче'],
  ['numeral-suffix', '1946нче', '1946нчы'],
  ['numeral-suffix', '9дә', '9да'],
  ['numeral-suffix', '1940тә', '1940та'],
  ['numeral-suffix', '1950дан', '1950дән'],
  ['numeral-suffix', '1900нан', '1900нән'],
  ['numeral-suffix', '2000ның', '2000нең'],
  ['numeral-suffix', '100000ка', '100000кә'],
  ['numeral-suffix', '10не', '10ны'],
  ['numeral-suffix', '30ләр', '30лар'],
  ['numeral-suffix', '1945НЧЫ', '1945НЧЕ'],
  // После «лар» — окончания: ряд меняется вместе с аффиксом.
  ['numeral-suffix', '1945ларда', '1945ләрдә'],
  ['numeral-suffix', '1945-нарның', '1945-нәрнең'],
  // После «нчы/нче» остальное слово не разбирается; замену даём, только если оно — окончание.
  ['numeral-suffix', '5нчыдан', '5нчедән'],
  ['numeral-suffix', '5нчылык', null],
  ['numeral-suffix', '1945-46нче', '46нчы'],
  ['numeral-suffix', '1960гә', '1960га'],
  ['numeral-suffix', '1970га', '1970гә'],
  ['numeral-suffix', '1980га', '1980гә'],
  ['numeral-suffix', '1990гә', '1990га'],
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
  // Чувашские буквы не спасают слово, если рядом есть другая латиница; «ö» и «ä» не чувашские.
  ['mixed-script', 'сурăx', null],
  ['mixed-script', 'Советскöй', null],
  ['mixed-script', 'кäләм', null],
  // Римское число с кириллическими «Х», «С», «М»: замена на латиницу, аффикс не меняется.
  ['mixed-script', 'ХVIII', 'XVIII'],
  ['mixed-script', 'ХVI', 'XVI'],
  ['mixed-script', 'ХVIнчы', 'XVIнчы'],
  ['mixed-script', 'XIХ', 'XIX'],
  ['mixed-script', 'XХ', 'XX'],
  ['mixed-script', 'XХнче', 'XXнче'],
  // Без латинской «I» или «V» на латиницу меняется только число из одних «Х».
  ['mixed-script', 'МCМLXXнче', null],
  ['mixed-script', 'СD', null],
  ['mixed-script', 'ХL', null],
  // Неправильная запись числа: замены нет.
  ['mixed-script', 'ХIIII', null],
  // Из одних «С» и «М» может быть и сокращение: остаётся замена на кириллицу.
  ['mixed-script', 'CМ', 'СМ'],
  ['foreign-letters', 'термостағы', null],
  // Без пометы языка скобки ничего не меняют.
  ['foreign-letters', 'хәстәханә (7 нче ҡала)', null],
  ['foreign-letters', 'закон (риза булмаган очраҡта)', null],
  ['foreign-letters', 'Влах (җиңеп чыға)', null],
  // Помета действует только до скобки или пометы другого языка.
  ['foreign-letters', '(баш. Өфө) ҡала', null],
  ['foreign-letters', '(баш. Өфө, тат. ҡала)', null],
  ['foreign-letters', '(баш. Өфө; русча ҡала)', null],
  // Незакрытая скобка не отключает правило.
  ['foreign-letters', '(баш. сүзе\nшәһәр ҡала', null],
  ['foreign-letters', '(баш. ҡала', null],
  ['foreign-letters', '(баш. Өфө, татар. ҡала)', null],
  // Помета в конце строки освобождает только свою строку и только после предыдущей отдельной пометы.
  ['foreign-letters', 'ҡала\n144 с. (чув.)', null],
  ['foreign-letters', '144 с. (чув.)\nҡала', null],
  ['foreign-letters', 'ҡала (рус.)', null],
  ['foreign-letters', 'ҡала (тат.)', null],
  // «Каз.:» — город издания, а не помета.
  ['foreign-letters', 'Повесть. — Каз.: ҡала, 1999. (рус.)', null],
  ['foreign-letters', 'ҡала — 1 б. (рус.) Китап. — 2 б. (чув.)', null],
  ['foreign-letters', 'ҡала — 1 б. (татар.) Китап. — 2 б. (чув.)', null],
  ['foreign-letters', 'Ӑҫта (чув.). — 144 с. (рус.)', null],
  // Помета в середине строки и обычное слово в скобках строку не освобождают.
  ['foreign-letters', 'Ул ҡалада (баш.) яши', null],
  ['foreign-letters', 'ҡала (чув.) — 144 с.', null],
  ['foreign-letters', 'ҡала (башы)', null],
  ['foreign-letters', 'ҡала (эшнең башы, баш.)', null],
  ['foreign-letters', 'ҡала (чув.)..', null],
  ['foreign-letters', '(баш. сүзе\nҡала)', null],
  // «баш» не в начале части скобок — обычное слово.
  ['foreign-letters', '(эшнең башы — баш. ҡала)', null],
  ['dash-spacing', 'Казан—башкала', ' — '],
  // Пробел только с одной стороны: добавляется недостающий.
  ['dash-spacing', 'Лас Харас (исп. Las Jaras)— Мексиканың торак пункты', ' —'],
  ['dash-spacing', 'Казан— башкала', ' —'],
  ['dash-spacing', 'Казан —башкала', '— '],
  ['dash-spacing', '«Идел»— журнал', ' —'],
  ['dash-spacing', 'журнал —«Идел»', '— '],
  ['dash-spacing', 'Башкала —(Казан)', '— '],
  ['dash-spacing', 'Казан\u00A0—башкала', '— '],
  // Кавычка после пробела, за которой идёт слово, открывающая.
  ['dash-spacing', 'Казан— "Идел"', ' —'],
  ['dash-spacing', 'Казан— “Идел”', ' —'],
  // Пункт списка со словом до тире — обычная строка.
  ['dash-spacing', '1) Казан —башкала', '— '],
  ['hyphen-dash', 'стегозаврларның борынгысы - хуаянгозавр', null],
  ['hyphen-dash', 'Аларның берселәре - стегозавр', null],
  ['hyphen-dash', 'Василий Энгельгардт (1828-1915) - Россия астрономы', null],
  ['hyphen-dash', '«Идел» - журнал', null],
  ['hyphen-dash', 'Башкала - «Казан»', null],
  ['hyphen-dash', 'Башкала - (Казан)', null],
  ['hyphen-dash', '- Казан - башкала', null],
  ['hyphen-dash', '1) Казан - башкала', null],
  // Числительное только с одной стороны — не диапазон.
  ['hyphen-dash', 'Аларның саны - биш', null],
  ['hyphen-dash', 'Берсе - стегозавр', null],
  ['hyphen-dash', 'Аның атасы - анатом', null],
  // Парные слова и диапазоны тоже находятся: совет про дефис без пробелов для них верен.
  ['hyphen-dash', 'Анда ике - өчкә кадәр кеше бар', null],
  ['hyphen-dash', 'Алар бер - берсенә булыша', null],
  ['hyphen-dash', 'хатын - кыз', null],
  ['hyphen-dash', 'сентябрь - октябрь', null],
  // Одна буква только с одной стороны — не обозначения.
  ['hyphen-dash', '1928 елдан - Н.В. Склифосовский', null],
  ['hyphen-dash', 'Монда х - билгесез', null],
  ['punctuation-spacing', 'Йолдызлы , Юлдашлар', ','],
  ['punctuation-spacing', 'нигез салынган .', '.'],
  ['punctuation-spacing', '«Идел» !', '!'],
  ['punctuation-spacing', '1946 \u00A0?', '?'],
  ['punctuation-spacing', 'Лист , "Идел"', ','],
  ['punctuation-spacing', 'бара\u0301 ,', ','],
  ['punctuation-spacing', 'премиясе ( 1946) — югары', '('],
  ['punctuation-spacing', 'премиясе (1946 ) — югары', ')'],
  ['punctuation-spacing', 'ислам ( "Islam")', '('],
  ['punctuation-spacing', 'медале((31.07.1953) )', ')'],
  ['quotes', 'Ул "Идел" журналын укый', '«Идел»'],
  ['quotes', '“Идел”дә басылган', '«Идел»'],
  ['numeral-plural', 'Өстәлдә биш китаплар ята', 'биш китап'],
  ['numeral-plural', 'Анда 12 кешеләргә урын бар', null],
  // Из слов на -лык/-лек пропускаются только меры времени и возраста.
  ['numeral-plural', 'ун дәреслекләр', 'ун дәреслек'],
  ['numeral-plural', 'өч сүзлекләр', 'өч сүзлек'],
  ['numeral-plural', 'биш сөлекләр', 'биш сөлек'],
  // Служебные слова и слова без окончания принадлежности — не признак изафета.
  ['numeral-plural', 'биш китаплар иде', 'биш китап'],
  ['numeral-plural', 'биш китаплар өчен', 'биш китап'],
  ['numeral-plural', 'биш китаплар генә', 'биш китап'],
  ['numeral-plural', 'биш китаплар тарафыннан', 'биш китап'],
  ['numeral-plural', 'биш китаплар ята', 'биш китап'],
  // Падеж у первого существительного, знак препинания между словами — тоже не изафет.
  ['numeral-plural', 'биш укучыларны төркеме', null],
  ['numeral-plural', 'биш китаплар, бакчасы', 'биш китап'],
  ['numeral-plural', 'өч бүлекләр бар', 'өч бүлек'],
  ['numeral-plural', 'биш һәм алты китаплар', 'алты китап'],
  ['numeral-plural', 'алма һәм 5 китаплар', '5 китап'],
  ['vowel-harmony', 'китапләр', 'китаплар'],
  ['vowel-harmony', 'өйлардан', 'өйләрдән'],
  ['vowel-harmony', 'көннарны', 'көннәрне'],
  ['vowel-harmony', 'депутатләр', 'депутатлар'],
  ['vowel-harmony', 'Китапләр', 'Китаплар'],
  ['vowel-harmony', 'Көннарны', 'Көннәрне'],
  ['vowel-harmony', 'ӨЙЛАР', 'ӨЙЛӘР'],
  ['vowel-harmony', 'урманнәр', 'урманнар'],
  // Исключение — только «фирка», а не все основы на -ка и не все арабские заимствования.
  ['vowel-harmony', 'вакыйгаләр', 'вакыйгалар'],
  ['vowel-harmony', 'гастролләрендә', null],
  ['vowel-harmony', 'журналләр', null],
  ['vowel-harmony', 'күллар', 'күлләр'],
  // После «р» тоже мог потеряться «ь»: «шигырьләре», а не «шигырлары».
  ['vowel-harmony', 'шигырләре', null],
  ['vowel-harmony', 'ШИГЫРЛӘР', null],
  // По форме не отличить от потерянного «ь», поэтому без замены и там, где перепутан аффикс.
  ['vowel-harmony', 'җырләр', null],
  // Замена остаётся: основа не на «л» и «р» или аффикс твёрдый.
  ['vowel-harmony', 'вакытләр', 'вакытлар'],
  ['vowel-harmony', 'түрлар', 'түрләр'],
  ['missing-letters', 'белэн', 'белән'],
  ['missing-letters', 'куп', 'күп'],
  ['missing-letters', 'иту', 'итү'],
  ['missing-letters', 'килэ', 'килә'],
  ['missing-letters', 'биру', 'бирү'],
  ['missing-letters', 'елнын', 'елның'],
  ['missing-letters', 'идарэ', 'идарә'],
  ['missing-letters', 'хэм', 'һәм'],
  ['missing-letters', 'сонгы', 'соңгы'],
  ['missing-letters', 'вулысның куп өлеше', 'күп'],
  ['missing-letters', '«килэ», диде', 'килә'],
];

for (const [rule, text, suggestion] of invalid) {
  test(`${rule} находит: ${text}`, () => {
    const found = lint(text, { only: [rule] });
    assert.equal(found.length, 1);
    assert.equal(found[0]?.suggestion ?? null, suggestion);
  });
}

// Сокращения с одной латинской буквой: --fix возвращает их к кириллице.
for (const [text, expected] of [
  ['MСХ РФ', 'МСХ РФ'],
  ['CХ институты', 'СХ институты'],
  ['ХC', 'ХС'],
  ['XС', 'ХС'],
  ['MСХның', 'МСХның'],
] as const) {
  test(`mixed-script --fix не переводит сокращение в латиницу: ${text}`, () => {
    assert.equal(fix(text, { only: ['mixed-script'] }), expected);
  });
}

const valid: [string, string][] = [
  ['punctuation-spacing', 'сүз ... сүз … сүз .. сүз . . . сүз . …'],
  ['punctuation-spacing', 'файл .txt, .NET, саны .5 һәм ,5, a != b, SELECT ?item'],
  ['punctuation-spacing', 'сүз :) сүз ;) сүз ;-) сүз : сүз'],
  ['punctuation-spacing', '— Москва ; Петроград : Гос. изд-во ; авыл (Казан) ; шәһәр'],
  ['punctuation-spacing', '( ) эш, [ ] эш, (  ), а ) эш, 1 ) эш, :( сүз, ( сүз'],
  ['punctuation-spacing', '(сүз: ) (, ) (Низамов, ) ( — сүз) ( ...)'],
  ['punctuation-spacing', 'сүз\n, сүз\n. (\nсүз\n) (сүз \nсүз )'],
  ['punctuation-spacing', 'http://example.com . ( http://example.com ) www.example.com ,'],
  ['foreign-letters', 'исем (баш. Башҡортостан Республикаһының атҡаҙанған мәҙәниәт хеҙмәткәре) — мактаулы исем'],
  ['foreign-letters', '(башк. Өфө), (каз. Қазақстан), (казакъ. Қазақ), (кырг. Кыргызстан, қ)'],
  ['foreign-letters', '(башкортча Өфө), (Казакъча: Қазақ), (рус. Уфа, баш. Өфө ҡалаһы)'],
  ['foreign-letters', '(рус. Уфа; башк. Өфө ҡалаһы, 1574), (укр. Київ, Львів)'],
  ['foreign-letters', '(баш. Өфө (иҫке исеме) ҡалаһы)'],
  ['foreign-letters', '(тат. Уфа, баш. Өфө ҡалаһы)'],
  // Отдельная помета в конце библиографической записи.
  ['foreign-letters', 'Евгений Турхан.\n- Ӑҫта эсӗ, юратӑвӑм?: суйласа илнисем. — Шупашкар: Ҫӗнӗ Вӑхӑт, 2008. — 144 с. (чув.)'],
  ['foreign-letters', 'Ҫӗнӗ Вӑхӑт (чув.)\r\nҪӗнӗ Вӑхӑт ( чув. ) . \r\nҪӗнӗ Вӑхӑт (чуаш.).'],
  ['foreign-letters', 'Өфө (башк.)\nАлматы (Казакъча.)\nӨфө (БАШ.)\u00A0'],
  ['foreign-letters', 'Китап. — 1 б. (рус.) Ҫӗнӗ Вӑхӑт. — 144 с. (чув.)'],
  ['foreign-letters', '(чув. Шупашкар, Ҫӗрпӳ) шәһәре'],
  ['mixed-script', 'SMSлар, WhatsAppта, XXнче, Xнчы, IT-компания'],
  ['mixed-script', 'Башка\u0301н, термостағы, қазақ'],
  ['mixed-script', 'SMSлаи\u0306, WhatsAppе\u0308'],
  ['mixed-script', 'об\u02BCєкт, її, Ђорђе, Љубав, Чӑваш, Ҫӗрпӳ'],
  // Чувашские «ă ĕ ç ÿ» латиницей, в том числе буквой со знаком.
  ['mixed-script', 'сурăх, Хĕл, Çĕрĕ, Чăваш, пухăнчĕç, кÿл, ĂКА, ĔÇŸ'],
  ['mixed-script', 'сура\u0306х, Хе\u0306л, C\u0327ӗр, ку\u0308л'],
  ['dash-spacing', 'Мәскәү — Россиянең башкаласы, хатын-кыз'],
  ['dash-spacing', '—Кем анда?\n  —Мин.\n- —беренче\n> —икенче'],
  ['dash-spacing', 'Килдем, —диде. Юк. —Ред. Кем? —диде. Шулай… —диде'],
  ['dash-spacing', '1941 —елда, елда— 1945, 5— кеше'],
  ['dash-spacing', 'Казан—\nбашкала, Казан\n—башкала, Казан— \nбашкала, Казан —\nбашкала'],
  ['dash-spacing', 'Казан– башкала, Казан -башкала'],
  // До тире в строке нет слова из двух и более букв: это начало строки или пункта списка.
  ['dash-spacing', '1) —Мин\n- [ ] —эш\n- [x] —эш\n- [X] —эш'],
  ['dash-spacing', 'а) —беренче\n◦ —Мин\n· —Мин\nКазан\n1) —Мин'],
  ['dash-spacing', 'а)— беренче\nА) —икенче\nii) —Мин\nIV)— дүртенче'],
  // Оборванная реплика перед закрывающей кавычкой.
  ['dash-spacing', '«Мин бит— », "Мин бит— ", “Мин бит— ”, „Мин бит— “'],
  ['dash-spacing', '«Мин бит— \u00A0»'],
  // Маркеры списка, в том числе вложенные и с номером.
  ['hyphen-dash', '- беренче\n  - икенче\n1) - өченче\nа) - дүртенче\nii) - бишенче\n(1) - алтынчы\n- [ ] - эш'],
  // Рядом цифры, латиница или другая пунктуация, пробелы не те.
  ['hyphen-dash', '1941 - 1945, Казан - 2005, XX - гасыр, Kazan - Казан, Шулай, - диде. Кем? - диде'],
  ['hyphen-dash', 'хатын-кыз, Казан -башкала, Казан- башкала, Казан  -  башкала, Казан -\nбашкала, Казан — башкала'],
  // Однобуквенные обозначения, в том числе с комбинируемым знаком.
  ['hyphen-dash', 'Формула: а - б - в. Монда х - у, и\u0306 - а аваз'],
  // Таблицы.
  ['hyphen-dash', '| Казан - башкала | шәһәр |\nКазан - башкала | шәһәр'],
  ['quotes', '«Идел» журналы, 5" экран, "Hello" сүзе'],
  ['quotes', '«Ул “Идел” журналын укый»'],
  ['numeral-plural', 'биш китап, йөз доллар, мең долларга, ун сәгатьләрдә'],
  ['numeral-plural', '90 елларда'],
  ['numeral-plural', '30 яшьләр'],
  ['numeral-plural', '10:00–19:00 арасында, аларның өч уллары'],
  ['numeral-plural', 'ике еллыкларга, бер еллыклар, ике еллыклар, 2 еллыклар'],
  ['numeral-plural', 'биш еллыкларны, өч айлыклар, ике көнлекләр, ике атналыклар'],
  ['numeral-plural', 'ун сәгатьлекләр, биш минутлыклар, ун яшьлекләр, ИКЕ ЕЛЛЫКЛАР'],
  // Изафет: число относится ко второму слову.
  ['numeral-plural', 'Районда 64 балалар бакчасы бар, биш укучылар төркеме, ике балалар йорты'],
  ['numeral-plural', '64 балалар бакчасында, ике балалар йортына, биш укучылар төркемен'],
  ['numeral-plural', 'өч балалар сады, ике укучылар советының, биш яшьләр берлегеннән, ИКЕ БАЛАЛАР ЙОРТЫ'],
  ['numeral-plural', 'биш укучылар фикер-карашы'],
  ['numeral-plural', '5 һәм 6 чакырылышларның депутаты, 5 яки 6 сыйныфларда'],
  ['numeral-plural', '5 я 6 сыйныфларда, 10\u00A0ҺӘМ\u00A011 сыйныфларда, 5, 6 һәм 7 сыйныфларда'],
  ['vowel-harmony', 'китаплар, өйләр, көннәр, урманнар, балаларыбыз'],
  ['vowel-harmony', 'Мәларен күленең ярында, Өйлар'],
  ['vowel-harmony', 'университетлар, рольләр, гастрольләр, журналлар, сәгатьләр, дөньялар, шигырьләр, доллар, алар'],
  ['vowel-harmony', 'җырлар, татарлар, Шигырьләренең'],
  ['vowel-harmony', 'сәяси фиркаләр, Фиркаләре, фиркаләрнең, фиркаләрендә, ФИРКАЛӘРГӘ, фиркалар'],
  // Ряд уже верный (остальное слово не проверяется).
  ['numeral-suffix', '1945гә, 1946га, 1940та, 1950дә, 2000дә, 5нчедән, 6нчы, 30ларда, 100дән, 45000гә'],
  // Через пробел берётся только «нчы/нче»: гектары и частицы.
  ['numeral-suffix', '5 га, 5 да, 6 дә, 5 та, 5 - га'],
  // Дроби, время, номера.
  ['numeral-suffix', '3,5га, 3.5га, 1/5га, 1⁄5га, 9:45да, 10’500га, 10\'500га'],
  // Ноль, группа «000» и миллионы.
  ['numeral-suffix', '0га, 05га, 1 000 000 нчы, 25 000га, 1000000нчы, 3000000га'],
  // Цифры внутри обозначения.
  ['numeral-suffix', 'А5га, ½5га'],
  // Слова, которые только начинаются так же.
  ['numeral-suffix', '5гасыр, 5данә, 5ларингит, 6-нәрсә'],
  // Обычные татарские, русские и киргизские слова.
  ['missing-letters', 'яна, ана, мактап, кон, тон, уку, сон, хам, гена, тел, кош, анын'],
  // Отклонённые формы: есть в других языках или сомнительны.
  ['missing-letters', 'идара, белан, мэр, рэп, вэнь, кератэктомия'],
  // Заглавные: имена и сокращения.
  ['missing-letters', 'Биру, Белэн, КУП, ИТУ, Хэм, куП'],
  // Часть другого слова, через дефис, рядом с цифрой или комбинируемым знаком.
  ['missing-letters', 'купер, скуп, ситуация, иту\u0301, ку\u0306п, куп5, 5куп, куп-куп, хэм-радио, Очен-Яун'],
  ['missing-letters', 'бер\u2010куп, куп\u2011тә, ку\u00ADиту, http://example.com/куп'],
];

for (const [rule, text] of valid) {
  test(`${rule} пропускает: ${text}`, () => {
    assert.deepEqual(lint(text, { only: [rule] }), []);
  });
}

test('missing-letters: warning с заменой, но без автоисправления', () => {
  const [f] = lint('сызык белэн', { only: ['missing-letters'] });
  assert.deepEqual([f?.severity, f?.suggestion, f?.fixable], ['warning', 'белән', undefined]);
  assert.equal(fix('сызык белэн', { only: ['missing-letters'] }), 'сызык белэн');
});

test('missing-letters: длинные строки проверяются быстро', () => {
  const start = performance.now();
  lint('куп'.repeat(100_000), { only: ['missing-letters'] });
  lint('куп '.repeat(100_000), { only: ['missing-letters'] });
  assert.ok(performance.now() - start < 3000);
});

test('foreign-letters: длинные строки с пометами и скобками проверяются быстро', () => {
  const start = performance.now();
  for (const piece of ['ҡ (чув.) ', '(чув.)', '(баш. ҡ) ', '( ', '(чув.)' + ' '.repeat(1000) + 'ҡ']) {
    lint(piece.repeat(piece.length > 100 ? 300 : 50_000), { only: ['foreign-letters'] });
  }
  lint(`(чув.)${' '.repeat(300_000)}ҡ`, { only: ['foreign-letters'] });
  assert.ok(performance.now() - start < 5000);
});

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

test('fix добавляет только недостающий пробел у тире', () => {
  assert.equal(fix('Казан— башкала, Уфа —шәһәр, "Идел"— журнал'), 'Казан — башкала, Уфа — шәһәр, «Идел» — журнал');
  assert.equal(fix('Казан\u00A0—башкала'), 'Казан\u00A0— башкала');
});

test('markdown: тире в коде и ссылках и после разметки не проверяется', () => {
  const text = '`Казан— башкала` <br> —Мин [сүз](/Казан—%20)\n\n```\nКазан —башкала\n```\n';
  assert.deepEqual(lint(text, { format: 'markdown', only: ['dash-spacing'] }), []);
});

test('markdown: дефис в коде не проверяется', () => {
  const text = '`Казан - башкала`\n\n```\nКазан - башкала\n```\n';
  assert.deepEqual(lint(text, { format: 'markdown', only: ['hyphen-dash'] }), []);
});

test('hyphen-dash отмечает только дефис и не предлагает замену', () => {
  const [f] = lint('Казан - башкала', { only: ['hyphen-dash'] });
  assert.deepEqual([f?.column, f?.text, f?.severity, f?.suggestion, f?.fixable], [7, '-', 'warning', undefined, undefined]);
  assert.match(f?.message ?? '', /тире.*дефис без пробелов/);
  assert.equal(fix('Казан - башкала'), 'Казан - башкала');
});

test('punctuation-spacing --fix убирает только пробелы, повторный запуск ничего не меняет', () => {
  const only = ['punctuation-spacing'];
  const fixed = fix('( сүз , сүз ) , (( 1946 )) !', { only });
  assert.equal(fixed, '(сүз, сүз), ((1946))!');
  assert.equal(fix(fixed, { only }), fixed);
});

test('punctuation-spacing --fix не трогает «;» в библиографическом описании', () => {
  const only = ['punctuation-spacing'];
  const text = '/ Я. Л. Окуневский ; С предисл. зам. нар. ком. — Москва ; Ленинград : Биомедгиз , 1922';
  assert.equal(fix(text, { only }), text.replace(' ,', ','));
});

test('punctuation-spacing --fix не считает скобки смайликов парными', () => {
  const only = ['punctuation-spacing'];
  for (const text of [
    'Начар :( ләкин яхшы :)',
    'Начар :-( ләкин яхшы :-)',
    'сүз ;( сүз сүз ;)',
    'сүз =( сүз сүз =)',
    '( сүз :) сүз',
  ]) {
    assert.equal(fix(text, { only }), text, text);
  }
  assert.equal(fix('а ( б :) в )', { only }), 'а (б :) в)');
});

test('punctuation-spacing --fix не приклеивает кавычку из двух запятых', () => {
  const only = ['punctuation-spacing'];
  for (const text of ['Ул ,,Идел" китабын укыган.', "Ул ,,Идел'' китабын", 'Ул ,,Идел“ китабын']) {
    for (const format of ['text', 'markdown'] as const) assert.equal(fix(text, { only, format }), text, format);
  }
  // Одиночная запятая рядом по-прежнему исправляется.
  assert.equal(fix('Ул , ,,Идел" китабы , диде', { only }), 'Ул, ,,Идел" китабы, диде');
});

test('punctuation-spacing --fix пропускает весь ряд скобок смайлика', () => {
  const only = ['punctuation-spacing'];
  for (const text of [
    'Начар :(( ләкин яхшы :))',
    'Начар :-(( ләкин :-))',
    'Начар =((( ләкин ;)))',
    '( сүз :))) сүз',
  ]) {
    assert.equal(fix(text, { only }), text, text);
  }
  // Ряд кончается на другом символе: дальше скобки снова парные.
  assert.equal(fix(':(( ( сүз ) :)) ( сүз )', { only }), ':(( (сүз) :)) (сүз)');
});

test('punctuation-spacing --fix не делает из числа в начале строки пункт списка', () => {
  const only = ['punctuation-spacing'];
  const text = [
    '2019 . Текст',
    '  2019 \u00A0.',
    '- 5 . сүз',
    '* 5 . сүз',
    '1. 5 . сүз',
    '> 5 . сүз',
    '>> - 5 . сүз',
  ].join('\n');
  for (const format of ['text', 'markdown'] as const) {
    assert.equal(fix(text, { only, format }), text, format);
    // Не в начале строки и не перед точкой пробел по-прежнему убирается.
    assert.equal(fix('ел 2019 . Текст\n2019 , Текст', { only, format }), 'ел 2019. Текст\n2019, Текст');
  }
});

test('markdown: punctuation-spacing не трогает код и ссылки и соседство с ними', () => {
  const text = '`a , b` `x` . ( `x` ) сүз ,`x` [сүз](/a) . <br> , ( <br> )\n\n```\nсүз , ( a )\n```\n';
  assert.deepEqual(lint(text, { format: 'markdown', only: ['punctuation-spacing'] }), []);
});

test('400 КБ из «1га » проверяются быстро и все находятся', { timeout: 30_000 }, () => {
  const count = 100_000;
  const start = performance.now();
  assert.equal(lint('1га '.repeat(count), { only: ['numeral-suffix'] }).length, count);
  assert.ok(performance.now() - start < 3000);
});

// «да» в конце нужно: без подходящих букв в строке регулярное выражение не перебирает позиции.
test('400 КБ цифр проверяются быстро', () => {
  const start = performance.now();
  lint(`${'1'.repeat(400_000)} да`, { only: ['numeral-suffix'] });
  assert.ok(performance.now() - start < 3000);
});

test('numeral-suffix: error с заменой, но без автоисправления', () => {
  const [f] = lint('1945га', { only: ['numeral-suffix'] });
  assert.deepEqual([f?.severity, f?.text, f?.suggestion, f?.fixable], ['error', '1945га', '1945гә', undefined]);
  assert.equal(fix('1945га'), '1945га');
});

test('неизвестное правило — ошибка', () => {
  assert.throws(() => lint('', { only: ['nope'] }), /nope/);
});

// Предел щедрый: квадратичный разбор на этих строках занимает от нескольких секунд до десятков.
for (const [name, unit, format] of [
  ['тире с пробелом после', 'а —б ', 'text'],
  ['тире с пробелом до', 'а— б ', 'text'],
  ['тире после слов', 'аб —б ', 'text'],
  ['строки с тире', 'аб —б\n', 'text'],
  ['кавычки в «ёлочках»', '«"а" ', 'text'],
  ['пробелы перед точками', 'а .б ', 'text'],
  ['открытые скобки', '( ', 'text'],
  ['пары скобок', '( а ) ', 'text'],
  ['латиница без пробелов', 'a', 'text'],
  ['точки и «@»', 'a.', 'text'],
  ['обратные апострофы', '`', 'markdown'],
  ['тильды', '~', 'markdown'],
  ['незакрытые комментарии', '<!--', 'markdown'],
] as const) {
  test(`400 КБ проверяются быстро: ${name}`, { timeout: 30_000 }, () => {
    const text = unit.repeat(Math.ceil(400_000 / unit.length));
    const start = performance.now();
    lint(text, { format });
    assert.ok(performance.now() - start < 3000);
  });
}

test('100 КБ проверяются быстро: пробелы перед тире', () => {
  const start = performance.now();
  lint(`${' '.repeat(100_000)}—а`);
  assert.ok(performance.now() - start < 3000);
});

test('400 КБ пробелов в скобках проверяются быстро', () => {
  const spaces = ' '.repeat(200_000);
  const start = performance.now();
  lint(`а${spaces}б(${spaces})`);
  assert.ok(performance.now() - start < 3000);
});

test('адрес почты сразу после другого адреса тоже прячется', () => {
  const text = 'a@b.com+hello@mail.ru сүз';
  assert.equal(mask(text, 'text'), `${'\uFFFC'.repeat(21)} сүз`);
});

test('markdown: незакрытый комментарий не прячет текст', () => {
  for (const text of ['<!-- "Идел"', '<!--> "Идел"', '<!---> "Идел"']) {
    assert.equal(lint(text, { format: 'markdown', only: ['quotes'] }).length, 1);
  }
  assert.deepEqual(lint('<!----> <!-- "Идел" -->', { format: 'markdown' }), []);
});

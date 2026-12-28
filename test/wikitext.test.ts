import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikitextToPlain } from '../scripts/wikitext.ts';

for (const [source, plain] of [
  ["'''Казан''' — [[Татарстан]]ның [[башкала|башкаласы]].", 'Казан — Татарстанның башкаласы.'],
  ['Лас Харас ({{lang-es|Las Jaras}})— авыл{{sfn|Х|{{y|1}}}}', 'Лас Харас (Las Jaras)— авыл'],
  ['== Исем ==\nсүз<ref name="a">x</ref> сүз<ref name="b" />\n[[Төркем:Авыллар]]', 'Исем\nсүз сүз'],
  ['[[Файл:a.jpg|thumb|[[Казан]] шәһәре]]сүз\n{| class="x"\n| а\n|}', 'сүз'],
] as const) {
  test(`викитекст: ${plain.slice(0, 30)}`, () => assert.equal(wikitextToPlain(source), plain));
}

import type { Format } from './types.ts';

/** Заполнитель: не буква, не пробел и не кавычка, поэтому правила через него не склеивают слова. */
export const FILLER = '\uFFFC';

const URL = /(?:https?:\/\/|www\.)[^\s<>«»"]+|[\w.+-]+@[\w-]+\.[\w.-]+/g;

const MARKDOWN = [
  /^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/g, // front matter
  /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*\1[`~]*[ \t]*$|(?![\s\S]))/gm, // блоки кода
  /(`+)(?!`)[^\n]*?[^`\n]\1(?!`)/g, // код в строке
  /<!--[\s\S]*?-->/g,
  /<\/?[a-zA-Z][^<>]*>/g,
  /(?<=\])\([^()\n]*(?:\([^()\n]*\)[^()\n]*)*\)/g, // адрес ссылки
];

/** Прячет код, разметку и ссылки. Длина и переводы строк не меняются. */
export function mask(text: string, format: Format): string {
  const patterns = format === 'markdown' ? [...MARKDOWN, URL] : [URL];
  let out = text;
  for (const pattern of patterns) {
    out = out.replace(pattern, (m) => m.replace(/[^\r\n]/g, FILLER));
  }
  return out;
}

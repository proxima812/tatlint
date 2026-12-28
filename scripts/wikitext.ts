/** Повторяет замену, пока она что-то меняет: так снимаются вложенные шаблоны и таблицы. */
function peel(text: string, pattern: RegExp, replacement: string): string {
  for (let i = 0; i < 12; i++) {
    const next = text.replace(pattern, replacement);
    if (next === text) break;
    text = next;
  }
  return text;
}

/** Оставляет от викитекста только прозу. Точность не нужна: это корпус для поиска ошибок линтера. */
export function wikitextToPlain(source: string): string {
  let text = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/<(ref|math|gallery|nowiki|source|syntaxhighlight|timeline)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    // Название на другом языке — часть предложения: {{lang-es|Las Jaras}}.
    .replace(/\{\{lang-[\w-]+\|([^{}|]*)[^{}]*\}\}/gi, '$1');
  text = peel(text, /\{\{[^{}]*\}\}/g, '');
  text = peel(text, /\{\|(?:(?!\{\|)[\s\S])*?\|\}/g, '');
  // Файлы и категории; подпись внутри файла может содержать обычные ссылки.
  text = text.replace(/\[\[(?:[^[\]|]*\|)?([^[\]:]*)\]\]/g, '$1');
  text = peel(text, /\[\[[^[\]]*\]\]/g, '');
  return text
    .replace(/\[https?:\/\/\S+ ?([^\]]*)\]/g, '$1')
    .replace(/'{2,}|<[^>]+>|__[A-Z]+__/g, '')
    .replace(/&nbsp;/g, '\u00A0')
    .replace(/^[=*#:;| ]+|[= ]+$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

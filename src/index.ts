import { mask } from './mask.ts';
import { rules } from './rules/index.ts';
import type { Finding, LintOptions } from './types.ts';

export { rules };
export type { Finding, Format, LintOptions, Match, Rule, Severity } from './types.ts';

/** Номер строки с нуля: двоичный поиск последнего начала строки не дальше позиции. */
function lineAt(lineStarts: number[], at: number): number {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (lineStarts[middle]! <= at) low = middle;
    else high = middle - 1;
  }
  return low;
}

function selectRules({ only, disable = [] }: LintOptions) {
  for (const id of [...(only ?? []), ...disable]) {
    if (!rules.some((r) => r.id === id)) throw new RangeError(`Неизвестное правило: ${id}`);
  }
  return rules.filter((r) => (!only || only.includes(r.id)) && !disable.includes(r.id));
}

export function lint(text: string, options: LintOptions = {}): Finding[] {
  const selected = selectRules(options);
  const masked = mask(text, options.format ?? 'text');
  const lineStarts = [0];
  for (const m of text.matchAll(/\n/g)) lineStarts.push(m.index + 1);

  const findings = selected.flatMap((rule) =>
    [...rule.check(masked)].map((match) => {
      const line = lineAt(lineStarts, match.start);
      return {
        ...match,
        ruleId: rule.id,
        severity: rule.severity,
        line: line + 1,
        column: match.start - (lineStarts[line] ?? 0) + 1,
        text: text.slice(match.start, match.end),
      };
    }),
  );
  return findings.sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Применяет безопасные замены. Пересекающиеся правки берутся следующим проходом. */
export function fix(text: string, options: LintOptions = {}): string {
  let current = text;
  for (let pass = 0; pass < 10; pass++) {
    let out = '';
    let cursor = 0;
    for (const f of lint(current, options)) {
      if (!f.fixable || f.suggestion === undefined || f.start < cursor) continue;
      // В замену могла попасть маскировка (код внутри кавычек): тогда не трогаем.
      if (f.suggestion.includes('\uFFFC')) continue;
      out += current.slice(cursor, f.start) + f.suggestion;
      cursor = f.end;
    }
    out += current.slice(cursor);
    if (out === current) break;
    current = out;
  }
  return current;
}

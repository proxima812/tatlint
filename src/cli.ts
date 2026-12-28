#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fix, lint, rules } from './index.ts';
import type { Format, LintOptions } from './types.ts';

const HELP = `tatlint — линтер текстов на татарском языке

Использование:
  tatlint [параметры] <файл...>
  cat text.txt | tatlint -

Параметры:
  --fix              применить безопасные замены в файлах (для «-» вывести результат)
  --json             вывести находки в JSON
  --only <id>        запустить только это правило (можно повторять)
  --disable <id>     выключить правило (можно повторять)
  --format <f>       text или markdown; по умолчанию по расширению файла
  --strict           считать предупреждения ошибками
  --list-rules       показать правила
  -h, --help         эта справка

Код выхода: 0 — ошибок нет, 1 — есть ошибки, 2 — неверный вызов или файл не прочитан.
`;

function main(): number {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      fix: { type: 'boolean' }, json: { type: 'boolean' }, strict: { type: 'boolean' },
      'list-rules': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
      only: { type: 'string', multiple: true }, disable: { type: 'string', multiple: true },
      format: { type: 'string' },
    },
  });
  if (values.help) { process.stdout.write(HELP); return 0; }
  if (values['list-rules']) {
    for (const r of rules) console.log(`${r.id}\t${r.severity}\t${r.description}`);
    return 0;
  }
  if (values.format && !['text', 'markdown'].includes(values.format)) {
    throw new Error(`Неизвестный формат: ${values.format}`);
  }
  if (positionals.length === 0) { process.stderr.write(HELP); return 2; }

  const report: object[] = [];
  let failed = false;
  for (const file of positionals) {
    const stdin = file === '-';
    let text = readFileSync(stdin ? 0 : file, 'utf8');
    const options: LintOptions = {
      format: (values.format as Format | undefined) ?? (/\.(md|mdx|markdown)$/i.test(file) ? 'markdown' : 'text'),
      ...(values.only && { only: values.only }),
      ...(values.disable && { disable: values.disable }),
    };
    if (values.fix) {
      const fixed = fix(text, options);
      if (stdin) process.stdout.write(fixed);
      else if (fixed !== text) writeFileSync(file, fixed);
      text = fixed;
    }
    // При `--fix -` stdout занят исправленным текстом.
    const print = stdin && values.fix ? console.error : console.log;
    for (const f of lint(text, options)) {
      if (f.severity === 'error' || values.strict) failed = true;
      if (values.json) report.push({ file, ...f });
      else {
        const hint = f.suggestion === undefined ? '' : ` → ${f.suggestion}`;
        print(`${file}:${f.line}:${f.column} ${f.severity} ${f.ruleId}: ${f.message}: ${f.text}${hint}`);
      }
    }
  }
  if (values.json) (values.fix && positionals.includes('-') ? console.error : console.log)(JSON.stringify(report, null, 2));
  return failed ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`tatlint: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

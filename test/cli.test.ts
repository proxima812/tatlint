import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const run = (args: string[], input = '') =>
  spawnSync(process.execPath, ['src/cli.ts', ...args], { input, encoding: 'utf8' });

test('коды выхода', () => {
  assert.equal(run(['-'], 'китаплар').status, 0);
  assert.equal(run(['-'], 'китапләр').status, 1);
  assert.equal(run(['-'], 'термостағы').status, 0);
  assert.equal(run(['--strict', '-'], 'термостағы').status, 1);
  assert.equal(run([]).status, 2);
  assert.equal(run(['нет-такого-файла.txt']).status, 2);
});

test('--json выдаёт разбираемый JSON', () => {
  const [f] = JSON.parse(run(['--json', '-'], 'китапләр').stdout);
  assert.equal(f.ruleId, 'vowel-harmony');
});

test('--fix для stdin пишет в stdout только текст', () => {
  assert.equal(run(['--fix', '-'], '"Идел" китапләр').stdout, '«Идел» китапләр');
});

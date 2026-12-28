export type Severity = 'error' | 'warning';

/** То, что возвращает правило. Смещения считаются по исходному тексту. */
export interface Match {
  start: number;
  end: number;
  message: string;
  /** Вариант замены для человека. */
  suggestion?: string;
  /** Можно ли применить suggestion автоматически через --fix. */
  fixable?: boolean;
}

export interface Rule {
  id: string;
  severity: Severity;
  description: string;
  /** Откуда взята норма: учебник, свод правил, решение носителя. */
  source: string;
  /** Текст приходит с замаскированными кодом и ссылками, длина сохранена. */
  check(text: string): Iterable<Match>;
}

export interface Finding extends Match {
  ruleId: string;
  severity: Severity;
  line: number;
  column: number;
  text: string;
}

export type Format = 'text' | 'markdown';

export interface LintOptions {
  format?: Format;
  /** Запустить только эти правила. */
  only?: string[];
  /** Выключить эти правила. */
  disable?: string[];
}

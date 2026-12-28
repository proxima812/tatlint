import type { Rule } from '../types.ts';
import { mixedScript } from './mixed-script.ts';
import { foreignLetters } from './foreign-letters.ts';
import { dashSpacing } from './dash-spacing.ts';
import { hyphenDash } from './hyphen-dash.ts';
import { punctuationSpacing } from './punctuation-spacing.ts';
import { quotes } from './quotes.ts';
import { numeralPlural } from './numeral-plural.ts';
import { vowelHarmony } from './vowel-harmony.ts';
import { numeralSuffix } from './numeral-suffix.ts';
import { missingLetters } from './missing-letters.ts';

export const rules: readonly Rule[] = [
  mixedScript, foreignLetters, dashSpacing, hyphenDash, punctuationSpacing, quotes,
  numeralPlural, vowelHarmony, numeralSuffix, missingLetters,
];

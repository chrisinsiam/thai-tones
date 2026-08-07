import type { ConsonantClass, RulePath, SyllableCategory } from './types.ts';
import { validMarksForClass } from './toneRules.ts';

const CLASSES: ConsonantClass[] = ['mid', 'high', 'low'];
const SYLLABLES: SyllableCategory[] = ['live', 'dead_short', 'dead_long'];

export function rulePathId(path: RulePath): string {
  return `${path.class}|${path.syllable}|${path.mark}`;
}

export function parseRulePathId(id: string): RulePath {
  const [cls, syllable, mark] = id.split('|') as [RulePath['class'], RulePath['syllable'], RulePath['mark']];
  return { class: cls, syllable, mark };
}

/** All 33 valid (class, syllable-type, tone-mark) combinations. */
export function enumerateRulePaths(): RulePath[] {
  const paths: RulePath[] = [];
  for (const cls of CLASSES) {
    for (const syllable of SYLLABLES) {
      for (const mark of validMarksForClass(cls)) {
        paths.push({ class: cls, syllable, mark });
      }
    }
  }
  return paths;
}

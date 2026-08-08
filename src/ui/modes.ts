import { CONSONANTS } from '../core/consonants.ts';
import { CLASS_LABELS, SYLLABLE_LABELS, MARK_LABELS, TONE_LABELS, TONE_ORDER } from '../core/labels.ts';
import { enumerateRulePaths, parseRulePathId, rulePathId } from '../core/rulePaths.ts';
import { generateSyllable } from '../core/syllableGenerator.ts';
import { determineTone, validMarksForClass } from '../core/toneRules.ts';
import type { ConsonantClass, SyllableCategory, ToneMark } from '../core/types.ts';
import type { RulePathStats } from '../srs/stats.ts';
import { recordRulePathAnswer, recordSubSkillAnswer, type PersistedState } from '../srs/storage.ts';
import type { ChoiceItem } from './components/AnswerChoices.ts';

export type ScaffoldKind = 'rule' | 'class' | null;

export interface DrillQuestion {
  displayMode: 'syllable' | 'prompt';
  syllableText?: string;
  promptClassText?: string;
  promptMarkText?: string;
  correctValue: string;
  correctLabel: string;
  breakdown: string | null;
}

export interface ModeConfig {
  key: string;
  title: string;
  hint: string | null;
  scaffold: ScaffoldKind;
  poolIds: (persisted: PersistedState) => string[];
  statsBucket: (persisted: PersistedState) => Record<string, RulePathStats>;
  choiceSet: ChoiceItem[];
  generate: (id: string) => DrillQuestion;
  record: (state: PersistedState, id: string, correct: boolean, now: number, elapsedMs?: number) => PersistedState;
  fallbackNotice?: (persisted: PersistedState) => string | null;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Rule-paths from the combined drill's history that are below a healthy accuracy threshold, weakest first. */
export function weakRulePathIds(persisted: PersistedState): string[] {
  const all = enumerateRulePaths().map(rulePathId);
  return all
    .filter((id) => {
      const s = persisted.rulePathStats[id];
      return s && s.attempts > 0 && s.ema < 0.6;
    })
    .sort((a, b) => persisted.rulePathStats[a].ema - persisted.rulePathStats[b].ema);
}

/** The one-line "why this tone" explanation for a rule-path, shared by the drill feedback and the round summary. */
export function describeRulePath(id: string): string {
  const path = parseRulePathId(id);
  return `${CLASS_LABELS[path.class]} class · ${SYLLABLE_LABELS[path.syllable]} syllable · ${MARK_LABELS[path.mark]}`;
}

function generateRulePathQuestion(id: string): DrillQuestion {
  const path = parseRulePathId(id);
  const inst = generateSyllable(path);
  return {
    displayMode: 'syllable',
    syllableText: inst.display,
    correctValue: inst.tone,
    correctLabel: TONE_LABELS[inst.tone],
    breakdown: describeRulePath(id),
  };
}

const TONE_CHOICES: ChoiceItem[] = TONE_ORDER.map((t) => ({ value: t, label: TONE_LABELS[t] }));

export const MODE_CONFIG: Record<string, ModeConfig> = {
  combined: {
    key: 'combined',
    title: 'Combined drill',
    hint: null,
    scaffold: 'rule',
    poolIds: () => enumerateRulePaths().map(rulePathId),
    statsBucket: (p) => p.rulePathStats,
    choiceSet: TONE_CHOICES,
    generate: generateRulePathQuestion,
    record: (p, id, correct, now, ms) => recordRulePathAnswer(p, id, correct, now, 'combined', ms),
  },

  class: {
    key: 'class',
    title: 'Sub-skill: consonant class',
    hint: 'Just identify mid / high / low class.',
    scaffold: 'class',
    poolIds: () => CONSONANTS.map((c) => c.char),
    statsBucket: (p) => p.subSkillStats.classId,
    choiceSet: [
      { value: 'mid', label: 'Mid' },
      { value: 'high', label: 'High' },
      { value: 'low', label: 'Low' },
    ],
    generate: (id) => {
      const entry = CONSONANTS.find((c) => c.char === id)!;
      return {
        displayMode: 'syllable',
        syllableText: entry.char,
        correctValue: entry.class,
        correctLabel: CLASS_LABELS[entry.class],
        breakdown: null,
      };
    },
    record: (p, id, correct, now, ms) => recordSubSkillAnswer(p, 'classId', id, correct, now, 'class', ms),
  },

  livedead: {
    key: 'livedead',
    title: 'Sub-skill: live / dead syllable',
    hint: "Consonant class doesn't matter here — just the syllable structure.",
    scaffold: null,
    poolIds: () => ['live', 'dead_short', 'dead_long'],
    statsBucket: (p) => p.subSkillStats.liveDeadId,
    choiceSet: [
      { value: 'live', label: 'Live' },
      { value: 'dead_short', label: 'Dead, short' },
      { value: 'dead_long', label: 'Dead, long' },
    ],
    generate: (id) => {
      const cls = pick<ConsonantClass>(['mid', 'high', 'low']);
      const category = id as SyllableCategory;
      const inst = generateSyllable({ class: cls, syllable: category, mark: 'none' });
      return {
        displayMode: 'syllable',
        syllableText: inst.display,
        correctValue: id,
        correctLabel: SYLLABLE_LABELS[category],
        breakdown: null,
      };
    },
    record: (p, id, correct, now, ms) => recordSubSkillAnswer(p, 'liveDeadId', id, correct, now, 'livedead', ms),
  },

  mark: {
    key: 'mark',
    title: 'Sub-skill: tone mark lookup',
    hint: "Just class + mark → tone. Live/dead doesn't matter for marked syllables.",
    scaffold: null,
    poolIds: () => {
      const ids: string[] = [];
      for (const cls of ['mid', 'high', 'low'] as ConsonantClass[]) {
        for (const mark of validMarksForClass(cls)) {
          if (mark !== 'none') ids.push(`${cls}|${mark}`);
        }
      }
      return ids;
    },
    statsBucket: (p) => p.subSkillStats.markId,
    choiceSet: TONE_CHOICES,
    generate: (id) => {
      const [cls, mark] = id.split('|') as [ConsonantClass, ToneMark];
      const correctTone = determineTone(cls, 'live', mark); // syllable arg is irrelevant for non-none marks
      return {
        displayMode: 'prompt',
        promptClassText: `${CLASS_LABELS[cls]} class`,
        promptMarkText: MARK_LABELS[mark],
        correctValue: correctTone,
        correctLabel: TONE_LABELS[correctTone],
        breakdown: null,
      };
    },
    record: (p, id, correct, now, ms) => recordSubSkillAnswer(p, 'markId', id, correct, now, 'mark', ms),
  },

  weakspots: {
    key: 'weakspots',
    title: 'Weak spots',
    hint: 'Rule-paths you get wrong most, drawn from your combined-drill history.',
    scaffold: 'rule',
    poolIds: (persisted) => {
      const weak = weakRulePathIds(persisted);
      return weak.length > 0 ? weak : enumerateRulePaths().map(rulePathId);
    },
    statsBucket: (p) => p.rulePathStats,
    choiceSet: TONE_CHOICES,
    generate: generateRulePathQuestion,
    record: (p, id, correct, now, ms) => recordRulePathAnswer(p, id, correct, now, 'weakspots', ms),
    fallbackNotice: (persisted) =>
      weakRulePathIds(persisted).length === 0 ? 'No weak spots yet — showing full random practice instead.' : null,
  },
};

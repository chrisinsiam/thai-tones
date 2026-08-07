import { enumerateRulePaths } from './core/rulePaths.ts';
import { generateSyllable } from './core/syllableGenerator.ts';
import type { Tone } from './core/types.ts';

const TONES: Tone[] = ['mid', 'low', 'falling', 'high', 'rising'];
const EXAMPLES_PER_TONE = 3;

function pickExamples() {
  const paths = enumerateRulePaths();
  const byTone = new Map<Tone, typeof paths>();
  for (const tone of TONES) byTone.set(tone, []);

  for (const path of paths) {
    const s = generateSyllable(path);
    byTone.get(s.tone)!.push(path);
  }

  // Re-generate (rather than reuse) so each row gets its own fresh syllable,
  // but sample from a spread of rule-paths per tone for variety.
  const rows: { display: string; tone: Tone; rulePathId: string }[] = [];
  for (const tone of TONES) {
    const candidatePaths = byTone.get(tone)!;
    const step = Math.max(1, Math.floor(candidatePaths.length / EXAMPLES_PER_TONE));
    for (let i = 0; i < EXAMPLES_PER_TONE && i * step < candidatePaths.length; i++) {
      const path = candidatePaths[i * step];
      const s = generateSyllable(path);
      rows.push({ display: s.display, tone: s.tone, rulePathId: s.rulePathId });
    }
  }
  return rows;
}

function findThaiVoice(): SpeechSynthesisVoice | undefined {
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('th'));
}

function speak(text: string, voice: SpeechSynthesisVoice | undefined) {
  const utter = new SpeechSynthesisUtterance(text);
  if (voice) utter.voice = voice;
  utter.lang = 'th-TH';
  utter.rate = 0.85;
  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

function render() {
  const voice = findThaiVoice();
  const info = document.getElementById('voiceInfo')!;
  info.textContent = voice
    ? `Using voice: ${voice.name} (${voice.lang})`
    : 'No Thai voice found — check System Settings > Accessibility > Spoken Content > System Voice, or try a browser with a Thai voice installed.';

  const tbody = document.getElementById('rows')!;
  tbody.innerHTML = '';
  for (const row of pickExamples()) {
    const tr = document.createElement('tr');

    const thaiTd = document.createElement('td');
    thaiTd.className = 'thai';
    thaiTd.textContent = row.display;

    const toneTd = document.createElement('td');
    toneTd.textContent = row.tone;

    const pathTd = document.createElement('td');
    pathTd.textContent = row.rulePathId;

    const btnTd = document.createElement('td');
    const btn = document.createElement('button');
    btn.textContent = '▶ Play';
    btn.onclick = () => speak(row.display, findThaiVoice());
    btnTd.appendChild(btn);

    tr.append(thaiTd, toneTd, pathTd, btnTd);
    tbody.appendChild(tr);
  }
}

speechSynthesis.onvoiceschanged = render;
render();

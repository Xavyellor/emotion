import './style.css';
import * as faceapi from 'face-api.js';
import { mapExpressionsToAndrei } from './emotionMap';
import { SupportTrigger } from './supportTrigger';
import {
  DETECT_INTERVAL_MS,
  loadFaceModels,
  startMirrorLoop,
  startUserWebcam,
  stopWebcam,
} from './mirrorLoop';

const NEUTRAL_SCORES: Record<string, number> = {
  neutral: 1,
  happy: 0,
  sad: 0,
  angry: 0,
  fearful: 0,
  disgusted: 0,
  surprised: 0,
};

function expressionsToScores(ex: faceapi.FaceExpressions): Record<string, number> {
  return {
    neutral: ex.neutral,
    happy: ex.happy,
    sad: ex.sad,
    angry: ex.angry,
    fearful: ex.fearful,
    disgusted: ex.disgusted,
    surprised: ex.surprised,
  };
}

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="app-header">
    <div class="title-row">
      <h1>Andrei — Digital Peer</h1>
      <span class="chip" title="All processing runs in your browser">Local-only</span>
    </div>
    <p class="subtitle">Real-time affect loop using your webcam. No video leaves your device.</p>
  </header>

  <main class="layout">
    <section class="panel mirror-panel" aria-label="Webcam mirror">
      <div class="panel-head">
        <span>Mirror</span>
        <span id="cam-badge" class="badge badge-off" hidden>Camera off</span>
      </div>
      <div class="video-wrap">
        <video id="webcam" playsinline muted></video>
      </div>
      <div class="controls">
        <button type="button" id="btn-start" class="btn primary">Start camera &amp; detection</button>
        <button type="button" id="btn-stop" class="btn" disabled>Stop</button>
        <label class="toggle">
          <input type="checkbox" id="chk-debug" />
          <span>Show expression details</span>
        </label>
      </div>
      <div id="debug-panel" class="debug-panel" hidden>
        <div class="debug-grid">
          <pre id="debug-out" class="debug-out"></pre>
          <div class="confidence">
            <div class="confidence-head">Confidence</div>
            <div id="confidence-bars" class="confidence-bars"></div>
          </div>
        </div>
        <p class="hint">
          Tip: lighting and camera angle strongly affect classification. Use this panel when tuning thresholds.
        </p>
      </div>
    </section>

    <section class="panel character-panel" aria-label="Andrei character">
      <div class="panel-head">
        <span>Andrei</span>
      </div>
      <div class="character-stage">
        <img id="andrei-img" src="/assets/images/characters/andrei/andrei_neutral.svg" alt="Andrei" width="280" height="280" />
        <div id="speech-bubble" class="speech-bubble" hidden role="status" aria-live="polite">
          <p class="speech-text">Want a hint or a different explanation? I’m here to help.</p>
          <div class="speech-actions">
            <button type="button" id="btn-dismiss" class="btn small">Dismiss</button>
            <button type="button" id="btn-okay" class="btn small ghost">I’m okay</button>
          </div>
        </div>
      </div>
      <p id="status-line" class="status-line" aria-live="polite">Idle — start the camera to begin.</p>
    </section>
  </main>

  <section class="demo-poses" aria-label="Demo poses not from the model">
    <h2>Demo poses</h2>
    <p class="demo-hint">These expressions are not produced by the classifier; use for storytelling or slides.</p>
    <div class="demo-buttons" id="demo-buttons"></div>
    <button type="button" id="btn-resume" class="btn small" hidden>Resume camera-driven expressions</button>
  </section>

  <footer class="footer">
    <details class="privacy">
      <summary>Privacy &amp; classroom note</summary>
      <p>
        This prototype processes webcam frames locally in your browser. It does not upload video, images, or expression
        scores. Always obtain consent before enabling cameras in a classroom setting.
      </p>
    </details>
  </footer>
`;

const DEMO_POSES = [
  ['Neutral', 'andrei_neutral.svg'],
  ['Thinking', 'andrei_thinking.svg'],
  ['Wink', 'andrei_wink.svg'],
  ['Tired', 'andrei_tired.svg'],
] as const;

const video = document.querySelector<HTMLVideoElement>('#webcam')!;
const andreiImg = document.querySelector<HTMLImageElement>('#andrei-img')!;
const btnStart = document.querySelector<HTMLButtonElement>('#btn-start')!;
const btnStop = document.querySelector<HTMLButtonElement>('#btn-stop')!;
const chkDebug = document.querySelector<HTMLInputElement>('#chk-debug')!;
const debugPanel = document.querySelector<HTMLDivElement>('#debug-panel')!;
const debugOut = document.querySelector<HTMLPreElement>('#debug-out')!;
const confidenceBars = document.querySelector<HTMLDivElement>('#confidence-bars')!;
const statusLine = document.querySelector<HTMLParagraphElement>('#status-line')!;
const camBadge = document.querySelector<HTMLSpanElement>('#cam-badge')!;
const speechBubble = document.querySelector<HTMLDivElement>('#speech-bubble')!;
const btnDismiss = document.querySelector<HTMLButtonElement>('#btn-dismiss')!;
const btnOkay = document.querySelector<HTMLButtonElement>('#btn-okay')!;
const demoButtons = document.querySelector<HTMLDivElement>('#demo-buttons')!;
const btnResume = document.querySelector<HTMLButtonElement>('#btn-resume')!;

for (const [label, file] of DEMO_POSES) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn small demo-btn';
  b.textContent = label;
  b.addEventListener('click', () => {
    andreiImg.src = `/assets/images/characters/andrei/${file}`;
  });
  demoButtons.append(b);
}

const support = new SupportTrigger();
let stopLoop: (() => void) | null = null;
let manualPose = false;

function setStatus(text: string) {
  statusLine.textContent = text;
}

function renderConfidenceBars(scores: Record<string, number>) {
  const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  confidenceBars.innerHTML = '';
  for (const [label, p] of entries) {
    const row = document.createElement('div');
    row.className = 'bar-row';

    const name = document.createElement('div');
    name.className = 'bar-label';
    name.textContent = label;

    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.width = `${Math.max(0, Math.min(1, p)) * 100}%`;
    bar.append(fill);

    const val = document.createElement('div');
    val.className = 'bar-val';
    val.textContent = p.toFixed(2);

    row.append(name, bar, val);
    confidenceBars.append(row);
  }
}

function updateDebug(map: ReturnType<typeof mapExpressionsToAndrei>) {
  if (!chkDebug.checked) {
    debugPanel.hidden = true;
    return;
  }
  debugPanel.hidden = false;
  debugOut.textContent = [
    `dominant: ${map.dominantModelExpression} (${map.topProbability.toFixed(3)})`,
    `second: ${map.secondExpression} (${map.secondProbability.toFixed(3)})`,
    `margin: ${map.margin.toFixed(3)}`,
    `supportAccumulate: ${map.supportAccumulate}`,
    `asset: ${map.file}`,
  ].join('\n');
}

function syncBubble(now: number) {
  const visible = support.isBubbleVisible();
  speechBubble.hidden = !visible;
  const snap = support.snapshot(now);
  if (!visible && snap.onCooldown && chkDebug.checked) {
    debugOut.textContent += `\ncooldown active`;
  }
}

btnDismiss.addEventListener('click', () => {
  support.dismiss(performance.now());
  syncBubble(performance.now());
});

btnOkay.addEventListener('click', () => {
  support.dismiss(performance.now());
  syncBubble(performance.now());
});

chkDebug.addEventListener('change', () => {
  if (!chkDebug.checked) debugPanel.hidden = true;
});

btnStart.addEventListener('click', async () => {
  btnStart.disabled = true;
  setStatus('Loading models…');
  camBadge.hidden = false;
  camBadge.textContent = 'Loading…';
  camBadge.className = 'badge';
  try {
    await loadFaceModels();
    setStatus('Starting camera…');
    await startUserWebcam(video);
    camBadge.textContent = 'Camera on';
    camBadge.className = 'badge badge-on';
    btnStop.disabled = false;
    manualPose = false;

    stopLoop = startMirrorLoop(video, {
      onFrame: ({ expressions }) => {
        const now = performance.now();
        const scores = expressions ? expressionsToScores(expressions) : NEUTRAL_SCORES;
        const map = mapExpressionsToAndrei(scores);

        if (!manualPose) {
          andreiImg.src = map.src;
        }

        support.tick(DETECT_INTERVAL_MS, map.supportAccumulate, now);
        syncBubble(now);

        if (!manualPose) {
          setStatus(
            `Mapped: ${map.file.replace('andrei_', '').replace('.svg', '')} · model: ${map.dominantModelExpression}`,
          );
        }
        updateDebug(map);
        if (chkDebug.checked) renderConfidenceBars(scores);
      },
      onError: (err) => {
        console.error(err);
        setStatus(`Detection error — check console.`);
      },
    });
    setStatus('Detecting every 500ms — all processing is local.');
  } catch (e) {
    console.error(e);
    setStatus(
      e instanceof Error ? `Could not start: ${e.message}` : 'Could not start camera or models.',
    );
    camBadge.textContent = 'Camera off';
    camBadge.className = 'badge badge-off';
    btnStart.disabled = false;
  }
});

btnStop.addEventListener('click', () => {
  stopLoop?.();
  stopLoop = null;
  stopWebcam(video);
  btnStop.disabled = true;
  btnStart.disabled = false;
  camBadge.textContent = 'Camera off';
  camBadge.className = 'badge badge-off';
  manualPose = false;
  btnResume.hidden = true;
  andreiImg.src = '/assets/images/characters/andrei/andrei_neutral.svg';
  setStatus('Stopped.');
  speechBubble.hidden = true;
});

demoButtons.addEventListener('click', () => {
  manualPose = true;
  btnResume.hidden = false;
  setStatus('Manual pose — expressions from camera are paused.');
});

btnResume.addEventListener('click', () => {
  manualPose = false;
  btnResume.hidden = true;
  setStatus('Following camera expressions again.');
});

import * as faceapi from 'face-api.js';

const MODEL_URI = '/models';
const DETECT_INTERVAL_MS = 500;

export async function loadFaceModels(): Promise<void> {
  await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URI);
  await faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URI);
}

export async function startUserWebcam(video: HTMLVideoElement): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
}

export function stopWebcam(video: HTMLVideoElement): void {
  const stream = video.srcObject as MediaStream | null;
  stream?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export type ExpressionFrame = {
  expressions: faceapi.FaceExpressions | null;
};

export type MirrorLoopHandlers = {
  onFrame: (frame: ExpressionFrame) => void;
  onError?: (err: unknown) => void;
};

/**
 * Runs face detection every 500ms; skips if a previous frame is still processing.
 */
export function startMirrorLoop(
  video: HTMLVideoElement,
  handlers: MirrorLoopHandlers,
): () => void {
  let stopped = false;
  let busy = false;

  const run = async () => {
    if (stopped || busy) return;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    busy = true;
    try {
      const result = await faceapi
        .detectSingleFace(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 }),
        )
        .withFaceExpressions();
      const expressions = result?.expressions ?? null;
      handlers.onFrame({ expressions });
    } catch (e) {
      handlers.onError?.(e);
    } finally {
      busy = false;
    }
  };

  const id = window.setInterval(() => {
    void run();
  }, DETECT_INTERVAL_MS);

  return () => {
    stopped = true;
    window.clearInterval(id);
  };
}

export { DETECT_INTERVAL_MS };

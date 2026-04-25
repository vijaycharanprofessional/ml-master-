// ============================================
// TensorFlow.js loaded from CDN
// Access via window globals
// ============================================

declare global {
  interface Window {
    tf: any;
    mobilenet: any;
    poseDetection: any;
  }
}

async function ensureTF() {
  while (typeof window.tf === 'undefined') {
    await new Promise((r) => setTimeout(r, 100));
  }
  if (window.tf.getBackend() !== 'webgl') {
    await window.tf.setBackend('webgl');
    await window.tf.ready();
  }
  return window.tf;
}

async function ensureMobilenet() {
  await ensureTF();
  while (typeof window.mobilenet === 'undefined') {
    await new Promise((r) => setTimeout(r, 100));
  }
  return window.mobilenet;
}

async function ensurePoseDetection() {
  await ensureTF();
  while (typeof window.poseDetection === 'undefined') {
    await new Promise((r) => setTimeout(r, 100));
  }
  return window.poseDetection;
}

// ============================================
// KNN Classifier
// ============================================
export class KNNClassifier {
  private examples: { features: number[]; label: number }[] = [];
  private labels: string[] = [];

  setLabels(labels: string[]) {
    this.labels = labels;
  }

  addExample(features: number[], labelIndex: number) {
    this.examples.push({ features: [...features], label: labelIndex });
  }

  clear() {
    this.examples = [];
  }

  predict(features: number[], k: number = 5, threshold: number = 0.25): { label: string; labelIndex: number; confidences: Record<string, number> } | null {
    if (this.examples.length === 0 || this.labels.length === 0) return null;

    const distances = this.examples.map((ex) => ({
      label: ex.label,
      distance: this.euclideanDistance(features, ex.features),
    }));

    distances.sort((a, b) => a.distance - b.distance);
    const neighbors = distances.slice(0, Math.min(k, distances.length));

    // Use inverse distance weighting for better confidence
    const weights = new Map<number, number>();
    let totalWeight = 0;
    neighbors.forEach((n) => {
      // Inverse distance: closer = higher weight
      const weight = 1 / (n.distance + 0.0001);
      weights.set(n.label, (weights.get(n.label) || 0) + weight);
      totalWeight += weight;
    });

    const confidences: Record<string, number> = {};
    this.labels.forEach((label, idx) => {
      const w = weights.get(idx) || 0;
      confidences[label] = totalWeight > 0 ? w / totalWeight : 0;
    });

    // Find best label
    let bestLabel = -1;
    let bestConfidence = 0;
    Object.entries(confidences).forEach(([labelIdxStr, conf]) => {
      const idx = parseInt(labelIdxStr);
      if (conf > bestConfidence) {
        bestConfidence = conf;
        bestLabel = idx;
      }
    });

    // If confidence is below threshold, return null (no prediction)
    if (bestConfidence < threshold || bestLabel === -1) {
      return null;
    }

    return {
      label: this.labels[bestLabel],
      labelIndex: bestLabel,
      confidences,
    };
  }

  private euclideanDistance(a: number[], b: number[]): number {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      sum += (a[i] - b[i]) ** 2;
    }
    return Math.sqrt(sum);
  }

  getExampleCount(): number {
    return this.examples.length;
  }

  getExamplesPerClass(): Record<string, number> {
    const counts: Record<string, number> = {};
    this.examples.forEach((ex) => {
      const label = this.labels[ex.label] || 'Unknown';
      counts[label] = (counts[label] || 0) + 1;
    });
    return counts;
  }
}

// ============================================
// Image Model (MobileNet feature extractor)
// ============================================
let mobilenetModel: any = null;

export async function loadMobileNet(): Promise<any> {
  await ensureTF();
  const mnMod = await ensureMobilenet();
  if (!mobilenetModel) {
    mobilenetModel = await mnMod.load({ version: 2, alpha: 1.0 });
  }
  return mobilenetModel;
}

export async function extractImageFeatures(
  model: any,
  image: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<number[]> {
  await ensureTF();
  const embedding = model.infer(image, true);
  const features = await embedding.data();
  embedding.dispose();
  return Array.from(features);
}

// ============================================
// Pose Model (MoveNet)
// ============================================
let poseDetector: any = null;

export async function loadPoseDetector(): Promise<any> {
  await ensureTF();
  const pdMod = await ensurePoseDetection();
  if (!poseDetector) {
    poseDetector = await pdMod.createDetector(
      pdMod.SupportedModels.MoveNet,
      {
        modelType: pdMod.movenet?.modelType?.SINGLEPOSE_LIGHTNING || 'SINGLEPOSE_LIGHTNING',
      }
    );
  }
  return poseDetector;
}

export async function detectPose(
  detector: any,
  video: HTMLVideoElement
): Promise<any | null> {
  const poses = await detector.estimatePoses(video);
  return poses.length > 0 ? poses[0] : null;
}

export function extractPoseFeatures(pose: any): number[] | null {
  if (!pose.keypoints || pose.keypoints.length === 0) return null;

  const keypoints = pose.keypoints;
  const features: number[] = [];

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  keypoints.forEach((kp: any) => {
    if (kp.score && kp.score > 0.3) {
      minX = Math.min(minX, kp.x);
      minY = Math.min(minY, kp.y);
      maxX = Math.max(maxX, kp.x);
      maxY = Math.max(maxY, kp.y);
    }
  });

  const width = maxX - minX || 1;
  const height = maxY - minY || 1;

  keypoints.forEach((kp: any) => {
    const nx = width > 0 ? (kp.x - minX) / width : 0;
    const ny = height > 0 ? (kp.y - minY) / height : 0;
    features.push(nx, ny, kp.score || 0);
  });

  return features;
}

export function drawPose(
  canvas: HTMLCanvasElement,
  pose: any,
  videoWidth: number,
  videoHeight: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = videoWidth;
  canvas.height = videoHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const keypoints = pose.keypoints;
  const pairs = [
    [0, 1], [0, 2], [1, 3], [2, 4], [5, 6],
    [5, 7], [7, 9], [6, 8], [8, 10], [5, 11],
    [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  ];

  ctx.strokeStyle = '#00FF00';
  ctx.lineWidth = 3;
  pairs.forEach(([i, j]) => {
    const kp1 = keypoints[i];
    const kp2 = keypoints[j];
    if (kp1.score && kp1.score > 0.3 && kp2.score && kp2.score > 0.3) {
      ctx.beginPath();
      ctx.moveTo(kp1.x, kp1.y);
      ctx.lineTo(kp2.x, kp2.y);
      ctx.stroke();
    }
  });

  keypoints.forEach((kp: any) => {
    if (kp.score && kp.score > 0.3) {
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#FF0000';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
}

// ============================================
// Audio Features
// ============================================
export function createAudioAnalyser(stream: MediaStream): {
  context: AudioContext;
  analyser: AnalyserNode;
  dataArray: Uint8Array;
} {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.8;
  const source = context.createMediaStreamSource(stream);
  source.connect(analyser);
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  return { context, analyser, dataArray };
}

export function extractAudioFeatures(analyser: AnalyserNode, dataArray: Uint8Array): number[] {
  (analyser as any).getByteFrequencyData(dataArray);
  const features: number[] = [];
  const binSize = Math.floor(dataArray.length / 64);
  for (let i = 0; i < 64; i++) {
    let sum = 0;
    for (let j = 0; j < binSize; j++) {
      sum += dataArray[i * binSize + j];
    }
    features.push(sum / binSize / 255);
  }
  return features;
}

export function drawAudioVisualization(
  canvas: HTMLCanvasElement,
  analyser: AnalyserNode,
  dataArray: Uint8Array,
  color: string = '#4285F4'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  (analyser as any).getByteFrequencyData(dataArray);
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const barWidth = (width / dataArray.length) * 2.5;
  let x = 0;

  for (let i = 0; i < dataArray.length; i++) {
    const barHeight = (dataArray[i] / 255) * height;
    ctx.fillStyle = color;
    ctx.fillRect(x, height - barHeight, barWidth, barHeight);
    x += barWidth + 1;
  }
}

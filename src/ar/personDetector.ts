import type {DetectedTargetBox} from '../game/types';

interface NativeFaceDetector {
  detect: (
    image: HTMLVideoElement | HTMLCanvasElement,
  ) => Promise<Array<{boundingBox: DOMRectReadOnly}>>;
}

/**
 * Self-contained real-time AR Person & Silhouette Detector.
 * Uses native hardware FaceDetector API when available + fast downsampled
 * vertical torso/motion silhouette clustering across the live camera feed,
 * requiring zero external CDN downloads so it runs offline in Android APK & PWA.
 */
export class CameraPersonDetector {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private prevLuma: Uint8Array | null = null;
  private faceDetector: NativeFaceDetector | null = null;
  private readonly sampleW = 96;
  private readonly sampleH = 72;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.sampleW;
    this.canvas.height = this.sampleH;
    this.ctx = this.canvas.getContext('2d', {willReadFrequently: true});

    const win = window as unknown as {
      FaceDetector?: new (opts: {fastMode: boolean; maxDetectedFaces: number}) => NativeFaceDetector;
    };
    if (typeof window !== 'undefined' && win.FaceDetector) {
      try {
        this.faceDetector = new win.FaceDetector({fastMode: true, maxDetectedFaces: 4});
      } catch {
        this.faceDetector = null;
      }
    }
  }

  public async detect(video: HTMLVideoElement | null): Promise<DetectedTargetBox[]> {
    if (!video || video.readyState < 2 || video.videoWidth === 0 || !this.ctx) {
      return [];
    }

    const boxes: DetectedTargetBox[] = [];

    // 1. Optional native FaceDetector -> extrapolate full upper-body hitbox below face
    if (this.faceDetector) {
      try {
        const faces = await this.faceDetector.detect(video);
        for (let i = 0; i < faces.length; i++) {
          const b = faces[i].boundingBox;
          const fx = b.x / video.videoWidth;
          const fy = b.y / video.videoHeight;
          const fw = b.width / video.videoWidth;
          const fh = b.height / video.videoHeight;

          const bodyW = Math.min(0.45, fw * 2.3);
          const bodyH = Math.min(0.85, fh * 4.2);
          const bodyX = Math.max(0, fx + fw * 0.5 - bodyW * 0.5);
          const bodyY = Math.max(0, fy - fh * 0.15);

          boxes.push({
            id: `cv_face_${i}`,
            x: bodyX,
            y: bodyY,
            w: bodyW,
            h: bodyH,
            centerX: bodyX + bodyW * 0.5,
            centerY: bodyY + bodyH * 0.35,
            confidence: 0.94,
            label: 'PLAYER SILHOUETTE',
            source: 'camera_cv',
          });
        }
      } catch {
        // Fallback to silhouette/motion pass below
      }
    }

    if (boxes.length > 0) {
      return boxes;
    }

    // 2. Fast 96x72 vertical motion + contrast silhouette column clustering
    this.ctx.drawImage(video, 0, 0, this.sampleW, this.sampleH);
    const frame = this.ctx.getImageData(0, 0, this.sampleW, this.sampleH).data;
    const currLuma = new Uint8Array(this.sampleW * this.sampleH);
    const colEnergy = new Float32Array(this.sampleW);
    const colTop = new Int16Array(this.sampleW).fill(this.sampleH);
    const colBottom = new Int16Array(this.sampleW).fill(0);

    for (let y = 0; y < this.sampleH; y++) {
      for (let x = 0; x < this.sampleW; x++) {
        const idx = y * this.sampleW + x;
        const p = idx * 4;
        const luma = (frame[p] * 77 + frame[p + 1] * 150 + frame[p + 2] * 29) >> 8;
        currLuma[idx] = luma;
        if (this.prevLuma) {
          const diff = Math.abs(luma - this.prevLuma[idx]);
          if (diff > 22) {
            colEnergy[x] += 1;
            if (y < colTop[x]) colTop[x] = y;
            if (y > colBottom[x]) colBottom[x] = y;
          }
        }
      }
    }
    this.prevLuma = currLuma;

    // Group adjacent active columns into human-proportioned clusters
    let startX = -1;
    let maxEnergy = 0;
    let minY = this.sampleH;
    let maxY = 0;

    const flushCluster = (endX: number) => {
      const widthCols = endX - startX;
      const heightRows = maxY - minY;
      if (widthCols >= 5 && heightRows >= 14 && maxEnergy >= 5) {
        const x = startX / this.sampleW;
        const y = minY / this.sampleH;
        const w = widthCols / this.sampleW;
        const h = heightRows / this.sampleH;
        boxes.push({
          id: `cv_sil_${boxes.length}`,
          x,
          y,
          w,
          h,
          centerX: x + w * 0.5,
          centerY: y + h * 0.4,
          confidence: Math.min(0.89, 0.55 + maxEnergy / 50),
          label: 'MOTION TARGET',
          source: 'camera_cv',
        });
      }
    };

    for (let x = 0; x < this.sampleW; x++) {
      if (colEnergy[x] >= 3) {
        if (startX === -1) {
          startX = x;
          maxEnergy = colEnergy[x];
          minY = colTop[x];
          maxY = colBottom[x];
        } else {
          maxEnergy = Math.max(maxEnergy, colEnergy[x]);
          minY = Math.min(minY, colTop[x]);
          maxY = Math.max(maxY, colBottom[x]);
        }
      } else if (startX !== -1) {
        flushCluster(x);
        startX = -1;
      }
    }
    if (startX !== -1) {
      flushCluster(this.sampleW - 1);
    }

    return boxes.slice(0, 3);
  }
}

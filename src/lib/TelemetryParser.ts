import type { TelemetryData, ParsedDataBatch } from '../types';

export class TelemetryParser {
  private worker: Worker | null = null;
  private onProgressCallback: ((batch: ParsedDataBatch) => void) | null = null;
  private onCompleteCallback: ((batch: ParsedDataBatch) => void) | null = null;
  private onErrorCallback: ((error: string) => void) | null = null;

  constructor() {
    this.initWorker();
  }

  private initWorker(): void {
    this.worker = new Worker(new URL('../workers/telemetry.worker.ts', import.meta.url), {
      type: 'module'
    });

    this.worker.onmessage = (e: MessageEvent) => {
      const { type, payload } = e.data;
      switch (type) {
        case 'progress':
          this.onProgressCallback?.(payload);
          break;
        case 'complete':
          this.onCompleteCallback?.(payload);
          break;
        case 'error':
          this.onErrorCallback?.(payload);
          break;
      }
    };

    this.worker.onerror = (error) => {
      this.onErrorCallback?.(error.message);
    };
  }

  public onProgress(callback: (batch: ParsedDataBatch) => void): void {
    this.onProgressCallback = callback;
  }

  public onComplete(callback: (batch: ParsedDataBatch) => void): void {
    this.onCompleteCallback = callback;
  }

  public onError(callback: (error: string) => void): void {
    this.onErrorCallback = callback;
  }

  public parse(data: ArrayBuffer, batchSize: number = 1000): void {
    this.worker?.postMessage({ type: 'parse', data, batchSize }, [data]);
  }

  public generateMockData(pointCount: number = 10000): ArrayBuffer {
    const buffer = new ArrayBuffer(pointCount * 64);
    const view = new DataView(buffer);
    const baseTime = Date.now() - pointCount * 100;

    for (let i = 0; i < pointCount; i++) {
      const offset = i * 64;
      const time = baseTime + i * 100;
      
      const rpmBase = 8000 + Math.sin(i * 0.01) * 500;
      const tempBase = 1200 + Math.sin(i * 0.008) * 100;
      const strainNoise = Math.random() * 50;

      view.setFloat64(offset, time, true);
      view.setUint32(offset + 8, 0x1A2B3C4D, true);
      view.setFloat32(offset + 12, rpmBase + Math.random() * 100, true);
      view.setFloat32(offset + 16, tempBase + Math.random() * 50, true);
      view.setFloat32(offset + 20, 35 + Math.random() * 5, true);
      view.setFloat32(offset + 24, 2.5 + Math.random() * 0.3, true);
      view.setFloat32(offset + 28, 0.8 + Math.random() * 0.2, true);

      for (let j = 0; j < 4; j++) {
        const bladeOffset = offset + 32 + j * 8;
        view.setFloat32(bladeOffset, 200 + strainNoise + j * 30, true);
        view.setFloat32(bladeOffset + 4, tempBase + j * 20 + Math.random() * 30, true);
      }
    }

    return buffer;
  }

  public reset(): void {
    this.worker?.postMessage({ type: 'reset' });
  }

  public dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}

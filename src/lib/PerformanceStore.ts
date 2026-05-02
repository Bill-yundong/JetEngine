import type { PerformanceSlice, TelemetryData } from '../types';

const DB_NAME = 'JetEngineDB';
const DB_VERSION = 1;
const STORE_NAME = 'performanceSlices';

export class PerformanceStore {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void>;

  constructor() {
    this.initPromise = this.initDB();
  }

  private async ensureInitialized(): Promise<void> {
    await this.initPromise;
    if (!this.db) {
      throw new Error('Database not initialized');
    }
  }

  private initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('engineId', 'engineId', { unique: false });
            store.createIndex('timestamp', 'timestamp', { unique: false });
            store.createIndex('degradationIndex', 'degradationIndex', { unique: false });
          }
      };
    });
  }

  public async saveSlice(slice: Omit<PerformanceSlice>): Promise<string> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.add(slice);

      request.onsuccess = () => resolve(slice.id);
      request.onerror = () => reject(request.error);
    });
  }

  public async getSlice(id: string): Promise<PerformanceSlice | null> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  public async getSlicesByEngine(engineId: string, limit: number = 100): Promise<PerformanceSlice[]> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('engineId');
      const request = index.getAll(engineId, limit);

      request.onsuccess = () => {
        const result = request.result || [];
        result.sort((a, b) => b.timestamp - a.timestamp);
        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
  }

  public async getSlicesByTimeRange(startTime: number, endTime: number): Promise<PerformanceSlice[]> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('timestamp');
      const range = IDBKeyRange.bound(startTime, endTime);
      const request = index.getAll(range);

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  public async getHighDegradationSlices(minIndex: number, limit: number = 50): Promise<PerformanceSlice[]> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('degradationIndex');
      const range = IDBKeyRange.lowerBound(minIndex);
      const request = index.getAll(range, limit);

      request.onsuccess = () => {
        const result = request.result || [];
        result.sort((a, b) => b.degradationIndex - a.degradationIndex);
        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
  }

  public async deleteSlice(id: string): Promise<void> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  public async getAllSlices(): Promise<PerformanceSlice[]> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const result = request.result || [];
        result.sort((a, b) => b.timestamp - a.timestamp);
        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
  }

  public async clearAll(): Promise<void> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  public createSliceFromTelemetry(telemetry: TelemetryData, notes?: string): PerformanceSlice {
    const degradationIndex = this.calculateDegradationIndex(telemetry);
    return {
      id: `slice-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: telemetry.timestamp,
      engineId: telemetry.engineId,
      parameters: { ...telemetry.parameters },
      bladeData: telemetry.bladeStrain.map(bs => ({ ...bs })),
      degradationIndex,
      notes
    };
  }

  private calculateDegradationIndex(telemetry: TelemetryData): number {
    const tempFactor = telemetry.parameters.temperature / 1500;
    const strainFactor = Math.max(...telemetry.bladeStrain.map(bs => bs.strain)) / 500;
    const vibrationFactor = telemetry.parameters.vibration / 2;
    
    return (tempFactor * 0.4 + strainFactor * 0.4 + vibrationFactor * 0.2) * 100;
  }

  public close(): void {
    this.db?.close();
    this.db = null;
  }
}

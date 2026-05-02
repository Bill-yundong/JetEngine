export interface TelemetryData {
  timestamp: number;
  engineId: string;
  parameters: EngineParameters;
  bladeStrain: BladeStrain[];
}

export interface EngineParameters {
  rpm: number;
  temperature: number;
  pressure: number;
  fuelFlow: number;
  vibration: number;
}

export interface BladeStrain {
  bladeId: number;
  position: 'root' | 'mid' | 'tip';
  strain: number;
  temperature: number;
}

export interface PerformanceSlice {
  id: string;
  timestamp: number;
  engineId: string;
  parameters: EngineParameters;
  bladeData: BladeStrain[];
  degradationIndex: number;
  notes?: string;
}

export interface ParsedDataBatch {
  totalPoints: number;
  processedPoints: number;
  data: TelemetryData[];
  summary: {
    avgTemperature: number;
    maxStrain: number;
    avgRpm: number;
  };
}

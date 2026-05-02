import type { TelemetryData, ParsedDataBatch } from '../types';

interface WorkerMessage {
  type: 'parse' | 'reset';
  data?: ArrayBuffer;
  batchSize?: number;
}

interface WorkerResponse {
  type: 'progress' | 'complete' | 'error';
  payload?: ParsedDataBatch | string;
}

let rawData: Uint8Array | null = null;

self.onmessage = (e: MessageEvent<WorkerMessage>) => {
  const { type, data, batchSize = 1000 } = e.data;

  switch (type) {
    case 'parse':
      if (data) {
        rawData = new Uint8Array(data);
        parseTelemetryData(rawData, batchSize);
      }
      break;
    case 'reset':
      rawData = null;
      break;
  }
};

function parseTelemetryData(buffer: Uint8Array, batchSize: number): void {
  try {
    const dataView = new DataView(buffer.buffer);
    const totalPoints = Math.floor(buffer.length / 64);
    const telemetryData: TelemetryData[] = [];
    
    let offset = 0;
    let processedPoints = 0;
    let totalTemp = 0;
    let maxStrain = 0;
    let totalRpm = 0;

    for (let i = 0; i < totalPoints; i++) {
      if (processedPoints > 0 && processedPoints % batchSize === 0) {
        const batch: ParsedDataBatch = {
          totalPoints,
          processedPoints,
          data: [...telemetryData],
          summary: {
            avgTemperature: totalTemp / processedPoints,
            maxStrain,
            avgRpm: totalRpm / processedPoints
          }
        };
        sendMessage('progress', batch);
        telemetryData.length = 0;
      }

      const telemetry = parseSingleTelemetry(dataView, offset);
      telemetryData.push(telemetry);
      
      totalTemp += telemetry.parameters.temperature;
      totalRpm += telemetry.parameters.rpm;
      telemetry.bladeStrain.forEach(bs => {
        if (bs.strain > maxStrain) maxStrain = bs.strain;
      });

      offset += 64;
      processedPoints++;
    }

    const finalBatch: ParsedDataBatch = {
      totalPoints,
      processedPoints,
      data: telemetryData,
      summary: {
        avgTemperature: totalTemp / processedPoints,
        maxStrain,
        avgRpm: totalRpm / processedPoints
      }
    };
    sendMessage('complete', finalBatch);
  } catch (error) {
    sendMessage('error', (error as Error).message);
  }
}

function parseSingleTelemetry(view: DataView, offset: number): TelemetryData {
  const timestamp = view.getFloat64(offset, true);
  const engineId = `ENG-${view.getUint32(offset + 8, true).toString(16).toUpperCase()}`;
  
  const parameters = {
    rpm: view.getFloat32(offset + 12, true),
    temperature: view.getFloat32(offset + 16, true),
    pressure: view.getFloat32(offset + 20, true),
    fuelFlow: view.getFloat32(offset + 24, true),
    vibration: view.getFloat32(offset + 28, true)
  };

  const bladeStrain: TelemetryData['bladeStrain'] = [];
  for (let i = 0; i < 4; i++) {
    const bladeOffset = offset + 32 + i * 8;
    bladeStrain.push({
      bladeId: i,
      position: ['root', 'mid', 'tip', 'mid'][i] as any,
      strain: view.getFloat32(bladeOffset, true),
      temperature: view.getFloat32(bladeOffset + 4, true)
    });
  }

  return {
    timestamp,
    engineId,
    parameters,
    bladeStrain
  };
}

function sendMessage(type: WorkerResponse['type'], payload: any): void {
  self.postMessage({ type, payload } as WorkerResponse);
}

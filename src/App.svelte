<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { EngineRenderer } from './lib/EngineRenderer';
  import { TelemetryParser } from './lib/TelemetryParser';
  import { PerformanceStore } from './lib/PerformanceStore';
  import type { TelemetryData, PerformanceSlice, EngineParameters, BladeStrain } from './types';

  let renderer: EngineRenderer | null = null;
  let parser: TelemetryParser | null = null;
  let store: PerformanceStore | null = null;

  let currentTelemetry: TelemetryData | null = null;
  let telemetryHistory: TelemetryData[] = [];
  let savedSlices: PerformanceSlice[] = [];
  let isPlaying = false;
  let playhead = 0;
  let parseProgress = 0;
  let statusMessage = 'Ready';

  let canvasContainer: HTMLDivElement;
  let playInterval: number | null = null;

  onMount(() => {
    renderer = new EngineRenderer(canvasContainer);
    parser = new TelemetryParser();
    store = new PerformanceStore();

    parser.onProgress((batch) => {
      parseProgress = (batch.processedPoints / batch.totalPoints) * 100;
      telemetryHistory = [...telemetryHistory, ...batch.data];
      statusMessage = `Processing: ${batch.processedPoints}/${batch.totalPoints}`;
    });

    parser.onComplete((batch) => {
      telemetryHistory = [...telemetryHistory, ...batch.data];
      parseProgress = 100;
      statusMessage = `Complete. ${batch.totalPoints} points loaded.`;
      loadSlices();
    });

    parser.onError((error) => {
      statusMessage = `Error: ${error}`;
    });

    loadSlices();
  });

  onDestroy(() => {
    if (playInterval) {
      clearInterval(playInterval);
      playInterval = null;
    }
    renderer?.dispose();
    parser?.dispose();
    store?.close();
  });

  async function loadSlices() {
    if (store) {
      savedSlices = await store.getAllSlices();
    }
  }

  function generateData() {
    if (playInterval) {
      clearInterval(playInterval);
      playInterval = null;
      isPlaying = false;
    }
    telemetryHistory = [];
    playhead = 0;
    parseProgress = 0;
    statusMessage = 'Generating and parsing data...';
    const mockData = parser?.generateMockData(50000);
    if (mockData && parser) {
      parser.parse(mockData, 5000);
    }
  }

  function togglePlay() {
    if (telemetryHistory.length === 0) {
      statusMessage = 'No data loaded. Click "Generate Telemetry" first.';
      return;
    }

    isPlaying = !isPlaying;

    if (isPlaying) {
      if (playhead >= telemetryHistory.length - 1) {
        playhead = 0;
      }
      playInterval = setInterval(() => {
        playhead = (playhead + 1) % telemetryHistory.length;
        updateDisplay();
      }, 50) as unknown as number;
    } else {
      if (playInterval) {
        clearInterval(playInterval);
        playInterval = null;
      }
    }
  }

  function setPlayhead(value: number) {
    playhead = value;
    updateDisplay();
  }

  function updateDisplay() {
    if (telemetryHistory.length > 0 && playhead < telemetryHistory.length) {
      currentTelemetry = telemetryHistory[playhead];
      renderer?.updateBladeStrain(currentTelemetry.bladeStrain);
      renderer?.updateEngineParameters(currentTelemetry.parameters);
    }
  }

  function saveCurrentSlice(notes: string = '') {
    if (currentTelemetry && store) {
      const slice = store.createSliceFromTelemetry(currentTelemetry, notes);
      store.saveSlice(slice);
      savedSlices = [slice, ...savedSlices];
      statusMessage = `Slice saved: ${slice.id}`;
    }
  }

  function loadSlice(slice: PerformanceSlice) {
    const mockTelemetry: TelemetryData = {
      timestamp: slice.timestamp,
      engineId: slice.engineId,
      parameters: slice.parameters,
      bladeStrain: slice.bladeData
    };
    currentTelemetry = mockTelemetry;
    renderer?.updateBladeStrain(slice.bladeData);
    renderer?.updateEngineParameters(slice.parameters);
    statusMessage = `Loaded slice: ${slice.id}`;
  }

  async function deleteSlice(id: string) {
    if (store) {
      await store.deleteSlice(id);
      savedSlices = savedSlices.filter(s => s.id !== id);
    }
  }

  function formatTime(timestamp: number): string {
    return new Date(timestamp).toLocaleString();
  }
</script>

<div class="app">
  <header class="header">
    <h1>Jet Engine Digital Twin</h1>
    <div class="status">{statusMessage}</div>
  </header>

  <main class="main-content">
    <div class="left-panel">
      <div class="canvas-container" bind:this={canvasContainer}></div>
      
      <div class="controls">
        <button class="btn-primary" on:click={generateData}>
          Generate Telemetry
        </button>
        <button class="btn-secondary" on:click={togglePlay}>
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button class="btn-secondary" on:click={() => currentTelemetry && saveCurrentSlice()}>
          Save Slice
        </button>
      </div>

      {#if parseProgress > 0 && parseProgress < 100}
        <div class="progress-bar">
          <div class="progress" style="width: {parseProgress}%"></div>
        </div>
      {/if}

      {#if telemetryHistory.length > 0}
        <div class="timeline">
          <input
            type="range"
            min="0"
            max={telemetryHistory.length - 1}
            bind:value={playhead}
            on:input={(e) => setPlayhead(parseInt((e.target as HTMLInputElement).value))}
          />
          <div class="timeline-label">
            {playhead + 1} / {telemetryHistory.length}
          </div>
        </div>
      {/if}

      {#if currentTelemetry}
        <div class="telemetry-panel">
          <h3>Current Parameters</h3>
          <div class="telemetry-grid">
            <div class="telemetry-item">
              <span class="label">RPM:</span>
              <span class="value">{currentTelemetry.parameters.rpm.toFixed(0)}</span>
            </div>
            <div class="telemetry-item">
              <span class="label">Temperature:</span>
              <span class="value">{currentTelemetry.parameters.temperature.toFixed(1)}°C</span>
            </div>
            <div class="telemetry-item">
              <span class="label">Pressure:</span>
              <span class="value">{currentTelemetry.parameters.pressure.toFixed(2)} bar</span>
            </div>
            <div class="telemetry-item">
              <span class="label">Fuel Flow:</span>
              <span class="value">{currentTelemetry.parameters.fuelFlow.toFixed(2)} kg/s</span>
            </div>
            <div class="telemetry-item">
              <span class="label">Vibration:</span>
              <span class="value">{currentTelemetry.parameters.vibration.toFixed(3)} g</span>
            </div>
          </div>

          <h4>Blade Strain</h4>
          <div class="blades-grid">
            {#each currentTelemetry.bladeStrain as blade}
              <div class="blade-item">
                <div class="blade-id">Blade {blade.bladeId} ({blade.position})</div>
                <div class="blade-strain">Strain: {blade.strain.toFixed(1)}</div>
                <div class="blade-temp">Temp: {blade.temperature.toFixed(1)}°C</div>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>

    <div class="right-panel">
      <h2>Saved Slices ({savedSlices.length})</h2>
      <div class="slices-list">
        {#each savedSlices as slice}
          <div class="slice-card">
            <div class="slice-header">
              <span class="slice-id">{slice.id.slice(0, 15)}...</span>
              <span class="degradation" style="color: hsl({120 - slice.degradationIndex * 1.2}, 80%, 50%)">
                {slice.degradationIndex.toFixed(1)}%
              </span>
            </div>
            <div class="slice-time">{formatTime(slice.timestamp)}</div>
            <div class="slice-actions">
              <button class="btn-small" on:click={() => loadSlice(slice)}>Load</button>
              <button class="btn-small btn-danger" on:click={() => deleteSlice(slice.id)}>Delete</button>
            </div>
          </div>
        {/each}
        {#if savedSlices.length === 0}
          <div class="empty-state">No saved slices yet. Save a slice to get started.</div>
        {/if}
      </div>
    </div>
  </main>
</div>

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: #0a0a1a;
    color: #e0e0e0;
    font-family: 'Segoe UI', system-ui, sans-serif;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 2rem;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
    border-bottom: 1px solid #2a2a4a;
  }

  .header h1 {
    margin: 0;
    font-size: 1.5rem;
    background: linear-gradient(90deg, #4facfe 0%, #00f2fe 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .status {
    font-size: 0.9rem;
    color: #4facfe;
  }

  .main-content {
    display: flex;
    flex: 1;
    overflow: hidden;
  }

  .left-panel {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 1.5rem;
    gap: 1rem;
    overflow-y: auto;
  }

  .canvas-container {
    flex: 1;
    min-height: 400px;
    background: radial-gradient(ellipse at center, #1a1a2e 0%, #0a0a1a 100%);
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid #2a2a4a;
  }

  .controls {
    display: flex;
    gap: 1rem;
  }

  .btn-primary, .btn-secondary, .btn-small, .btn-danger {
    padding: 0.75rem 1.5rem;
    border: none;
    border-radius: 8px;
    font-size: 1rem;
    cursor: pointer;
    transition: all 0.2s;
  }

  .btn-primary {
    background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    color: #0a0a1a;
    font-weight: 600;
  }

  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 15px rgba(79, 172, 254, 0.4);
  }

  .btn-secondary {
    background: #2a2a4a;
    color: #e0e0e0;
  }

  .btn-secondary:hover {
    background: #3a3a5a;
  }

  .btn-small {
    padding: 0.5rem 1rem;
    font-size: 0.875rem;
    background: #2a2a4a;
    color: #e0e0e0;
    border: none;
    border-radius: 6px;
    cursor: pointer;
  }

  .btn-small:hover {
    background: #3a3a5a;
  }

  .btn-danger {
    background: #dc2626;
  }

  .btn-danger:hover {
    background: #b91c1c;
  }

  .progress-bar {
    height: 8px;
    background: #2a2a4a;
    border-radius: 4px;
    overflow: hidden;
  }

  .progress {
    height: 100%;
    background: linear-gradient(90deg, #4facfe 0%, #00f2fe 100%);
    transition: width 0.3s;
  }

  .timeline {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .timeline input[type="range"] {
    width: 100%;
    accent-color: #4facfe;
  }

  .timeline-label {
    text-align: center;
    font-size: 0.875rem;
    color: #888;
  }

  .telemetry-panel {
    background: #1a1a2e;
    border-radius: 12px;
    padding: 1.5rem;
    border: 1px solid #2a2a4a;
  }

  .telemetry-panel h3 {
    margin: 0 0 1rem 0;
    color: #4facfe;
  }

  .telemetry-panel h4 {
    margin: 1.5rem 0 0.75rem 0;
    color: #00f2fe;
  }

  .telemetry-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
  }

  .telemetry-item {
    display: flex;
    justify-content: space-between;
    padding: 0.75rem;
    background: #0a0a1a;
    border-radius: 8px;
  }

  .telemetry-item .label {
    color: #888;
  }

  .telemetry-item .value {
    font-weight: 600;
    color: #4facfe;
  }

  .blades-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.75rem;
  }

  .blade-item {
    padding: 1rem;
    background: #0a0a1a;
    border-radius: 8px;
  }

  .blade-id {
    font-weight: 600;
    color: #00f2fe;
    margin-bottom: 0.5rem;
  }

  .blade-strain, .blade-temp {
    font-size: 0.875rem;
    color: #aaa;
  }

  .right-panel {
    width: 380px;
    background: #1a1a2e;
    border-left: 1px solid #2a2a4a;
    padding: 1.5rem;
    overflow-y: auto;
  }

  .right-panel h2 {
    margin: 0 0 1.5rem 0;
    color: #4facfe;
  }

  .slices-list {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .slice-card {
    background: #0a0a1a;
    border-radius: 10px;
    padding: 1rem;
    border: 1px solid #2a2a4a;
  }

  .slice-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
  }

  .slice-id {
    font-family: monospace;
    font-size: 0.875rem;
    color: #888;
  }

  .degradation {
    font-weight: 700;
    font-size: 1.1rem;
  }

  .slice-time {
    font-size: 0.8rem;
    color: #666;
    margin-bottom: 0.75rem;
  }

  .slice-actions {
    display: flex;
    gap: 0.5rem;
  }

  .empty-state {
    text-align: center;
    color: #666;
    padding: 2rem;
  }
</style>

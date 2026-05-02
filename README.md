# Jet Engine Digital Twin

A digital twin system for jet engine monitoring and analysis built with Svelte 5, TypeScript, and Three.js.

## Features

- **3D Engine Visualization**: Real-time 3D rendering of engine cross-section with turbine and compressor blades
- **Blade Strain Monitoring**: Dynamic color and scale changes based on strain and temperature data
- **Telemetry Data Processing**: Web Worker-based asynchronous parsing of large datasets
- **Performance Slicing**: IndexedDB storage of critical performance degradation slices
- **Interactive Playback**: Timeline controls for reviewing historical telemetry
- **Real-time Updates**: Smooth animation and parameter updates

## Tech Stack

- **Svelte 5**: Modern reactive UI framework
- **TypeScript**: Type-safe development
- **Three.js**: 3D graphics rendering
- **Web Workers**: Asynchronous data processing
- **IndexedDB**: Client-side data storage
- **Vite**: Fast development and build tool

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Preview Build

```bash
npm run preview
```

## Usage

1. Click "Generate Telemetry" to create sample engine data
2. Use "Play/Pause" to animate through the data
3. Drag the timeline slider to manually inspect specific points
4. Click "Save Slice" to store interesting telemetry snapshots
5. Load saved slices from the right panel to review them later

## Project Structure

```
src/
├── lib/
│   ├── EngineRenderer.ts      # Three.js 3D engine visualization
│   ├── TelemetryParser.ts     # Web Worker data parser wrapper
│   └── PerformanceStore.ts    # IndexedDB performance slice storage
├── workers/
│   └── telemetry.worker.ts    # Worker for parsing telemetry data
├── types/
│   └── index.ts               # TypeScript type definitions
├── App.svelte                 # Main application component
└── main.ts                    # Application entry point
```

## License

MIT

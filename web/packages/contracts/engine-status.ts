export type EngineStatus = {
  maxConcurrent: number;
  occupied: number;
  activeSimulations: number;
  waitingSessions: number;
  queued: number;
  processes: {
    pid?: number;
    command: string;
    kind: 'simulation' | 'probe' | 'interactive';
    state: 'starting' | 'running' | 'waiting' | 'stopping' | 'finalizing';
  }[];
  memory?: { reservedBytes: number; availableBytes: number; marginBytes: number };
};

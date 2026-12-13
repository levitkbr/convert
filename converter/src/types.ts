export type ConversionStatus = 'idle' | 'converting' | 'done' | 'error' | 'unsupported';

export interface QueueItem {
  id: string;
  file: File;
  targetFormat: string;
  status: ConversionStatus;
  progress: number;
  outputUrl?: string;
}

export interface EngineModule {
  convert: (file: File, targetFormat: string) => Promise<Blob>;
}
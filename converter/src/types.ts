export type ConversionStatus = 'idle' | 'converting' | 'done' | 'error';

export interface QueueItem {
  id: string;
  file: File;
  targetFormat: string;
  status: ConversionStatus;
  progress: number;
  outputUrl?: string;
}

export function getOutputOptions(filename: string): string[] {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';

  if (['png', 'jpg', 'jpeg', 'webp', 'heic'].includes(ext)) {
    return ['jpg', 'png', 'webp', 'pdf'].filter((f) => f !== ext);
  }
  if (['mp4', 'mov', 'mkv', 'webm'].includes(ext)) {
    return ['mp4', 'mp3', 'wav', 'gif'].filter((f) => f !== ext);
  }
  return ['zip'];
}
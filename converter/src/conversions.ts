export type EngineId =
  | 'canvas'
  | 'pdf-lib'
  | 'sheetjs'
  | 'magick-wasm'
  | 'ffmpegVideo'
  | 'ffmpegAudio'
  | '7z-wasm';

interface ConversionRule {
  engine: EngineId;
  inputs: string[];
  outputs: string[];
}

// Ordered by priority: first matching rule wins
export const CONVERSION_RULES: ConversionRule[] = [
  // 1. Native Browser API (fast, 0 KB)
  {
    engine: 'canvas',
    inputs: ['png', 'jpg', 'jpeg', 'webp'],
    outputs: ['png', 'jpg', 'webp'],
  },

  // 2. Pure JS
  {
    engine: 'pdf-lib',
    inputs: ['png', 'jpg', 'jpeg'],
    outputs: ['pdf'],
  },
  {
    engine: 'sheetjs',
    inputs: ['xlsx', 'xls', 'ods', 'csv'],
    outputs: ['xlsx', 'csv'],
  },

  // 3. Lazy-loaded WASM (heavy formats & fallbacks)
  {
    engine: 'magick-wasm',
    inputs: ['heic', 'heif', 'tiff', 'bmp', 'ico', 'avif'],
    outputs: ['jpg', 'png', 'webp', 'pdf'],
  },
  {
    engine: 'ffmpegVideo',
    inputs: ['mp4', 'mov', 'mkv', 'webm', 'avi'],
    outputs: ['mp4', 'mp3', 'wav', 'gif'],
  },
  {
    engine: 'ffmpegAudio',
    inputs: ['m4a', 'wav', 'flac', 'ogg', 'mp3'],
    outputs: ['mp3', 'wav', 'ogg'],
  },
  {
    engine: '7z-wasm',
    inputs: ['rar', '7z', 'tar', 'gz'],
    outputs: ['zip'],
  },
];

// Normalize extensions (e.g., "Photo.JPEG" -> "jpeg")
export function getExt(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() ?? '';
}

// Used by your UI dropdown
export function getOutputOptions(filename: string): string[] {
  const ext = getExt(filename);
  const outputs = new Set<string>();

  for (const rule of CONVERSION_RULES) {
    if (rule.inputs.includes(ext)) {
      rule.outputs.forEach((out) => {
        if (out !== ext) outputs.add(out);
      });
    }
  }

  return Array.from(outputs);
}

// Used by startConversion() to pick the fastest engine
export function findEngine(fromExt: string, toExt: string): EngineId | null {
  const match = CONVERSION_RULES.find(
    (rule) => rule.inputs.includes(fromExt) && rule.outputs.includes(toExt)
  );
  return match ? match.engine : null;
}
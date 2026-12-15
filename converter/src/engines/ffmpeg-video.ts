import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';

const ffmpeg = new FFmpeg();
let loadPromise: Promise<void> | null = null;

async function ensureLoaded() {
  if (ffmpeg.loaded) return;
  if (!loadPromise) {
    ffmpeg.on('log', ({ message }) => console.log('[ffmpeg]', message));
    loadPromise = ffmpeg.load({
      coreURL: await toBlobURL(coreURL, 'text/javascript'),
      wasmURL: await toBlobURL(wasmURL, 'application/wasm'),
    }).then(() => {});
  }
  await loadPromise;
}

export async function convert(file: File, outtype: string, _quality = 0.8): Promise<Blob> {
  await ensureLoaded();

  const id = crypto.randomUUID();
  const inExt = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const cleanOutExt = outtype.replace(/^\./, '').split('/').pop()!.toLowerCase();

  const inputName = `in_${id}.${inExt}`;
  const outputName = `out_${id}.${cleanOutExt}`;

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  try {
    const exitCode = await ffmpeg.exec(['-i', inputName, outputName]);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg failed with exit code ${exitCode} (check console logs above)`);
    }

    const data = await ffmpeg.readFile(outputName);
    if (typeof data === 'string') {
      throw new Error('Expected binary output from FFmpeg');
    }

    return new Blob([new Uint8Array(data)], { type: `video/${cleanOutExt}` });
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => {});
    await ffmpeg.deleteFile(outputName).catch(() => {});
  }
}
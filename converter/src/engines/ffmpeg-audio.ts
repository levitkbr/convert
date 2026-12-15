import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';

const ffmpeg = new FFmpeg();

export async function convert(file: File, outtype: string, _quality = 0.8): Promise<Blob> {
  const internalOutName = `output.${outtype}`;

  // Avoid reloading WASM if convert() is called more than once
  if (!ffmpeg.loaded) {
    await ffmpeg.load({
      coreURL: await toBlobURL(coreURL, 'text/javascript'),
      wasmURL: await toBlobURL(wasmURL, 'application/wasm'),
    });
  }

  await ffmpeg.writeFile('input.mp4', await fetchFile(file));
  await ffmpeg.exec(['-i', 'input.mp4', internalOutName]);

  const data = await ffmpeg.readFile(internalOutName);

  // Narrow `Uint8Array | string` so TypeScript knows `data` is a Uint8Array
  if (typeof data === 'string') {
    throw new Error('Expected binary output from FFmpeg');
  }

  // Clean up virtual filesystem to prevent memory leaks across conversions
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile(internalOutName);

  return new Blob([new Uint8Array(data)], { type: `audio/${outtype}` });
}

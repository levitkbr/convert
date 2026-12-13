// src/engines/canvas.ts
export async function convert(file: File, outtype: string, quality = 0.8): Promise<Blob> {
  const mimeSubtype = outtype === 'jpg' ? 'jpeg' : outtype;
  const mimeType = `image/${mimeSubtype}`;

  const bitmap = await createImageBitmap(file);

  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not initialize 2D canvas context.');
  }

  // Fill white background when converting transparent images to JPEG
  if (mimeSubtype === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          return reject(new Error('Canvas conversion failed.'));
        }
        if (blob.type !== mimeType) {
          return reject(new Error(`${mimeType} encoding is not supported in this browser.`));
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}
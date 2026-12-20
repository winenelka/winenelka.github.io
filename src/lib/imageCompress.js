/**
 * Resizes and re-encodes an image in the browser before upload.
 *
 * Phone cameras in Tunisia produce 3–6 MB JPEGs and plenty of users are on
 * metered data, so uploading originals costs them money and costs you
 * storage. 1600 px at quality 0.8 is indistinguishable in a portfolio grid
 * and usually lands under 300 KB.
 */
export async function compressImage(file, { maxSize = 1600, quality = 0.8 } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('NOT_AN_IMAGE');
  if (file.type === 'image/gif') return file;

  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (bitmap.close) bitmap.close();

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
  if (!blob) return file;
  // Never hand back something larger than what we were given.
  if (blob.size >= file.size) return file;

  const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
}

function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file);
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('DECODE_FAILED')); };
    img.src = url;
  });
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

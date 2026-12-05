const MAX_DIMENSION = 1400;
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;

export async function fileToOptimizedDataUrl(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP screenshot.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Screenshot file is too large (max 10 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  // If already small (< 1.2 MB), return directly without re-encoding
  if (rawDataUrl.length < 1_600_000) {
    return rawDataUrl;
  }

  // Downscale large phone screenshots cleanly via canvas
  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(
        1,
        MAX_DIMENSION / Math.max(img.width || 1, img.height || 1),
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

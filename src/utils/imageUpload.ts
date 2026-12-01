/**
 * Resizes and compresses an uploaded image file into a lightweight Data URL
 * suitable for localStorage persistence and fast rendering.
 */
export async function readAndResizeImageFile(
  file: File,
  maxDimension = 480
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer la imagen seleccionada.'));
      }
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  // Load into an Image to resize if needed
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('El archivo no corresponde a una imagen válida.'));
    image.src = rawDataUrl;
  });

  const { width, height } = img;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  // If already small enough in dimensions and file size, keep original (preserves PNG transparency)
  if (scale === 1 && file.size <= 160 * 1024) {
    return rawDataUrl;
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Preserve PNG/WebP transparency when applicable, otherwise encode JPEG
  if (file.type === 'image/png' || file.type === 'image/webp') {
    const webpUrl = canvas.toDataURL('image/webp', 0.85);
    if (webpUrl.startsWith('data:image/webp')) {
      return webpUrl;
    }
    return canvas.toDataURL('image/png');
  }

  return canvas.toDataURL('image/jpeg', 0.84);
}

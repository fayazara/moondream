/**
 * Client-only helpers for turning a File/Blob (upload) or a same-origin
 * URL (bundled sample image) into a downscaled JPEG data URI.
 *
 * We always send a data URI to the model instead of a URL. That keeps the
 * demo fully stateless (no upload step, no R2) and works identically in
 * local dev and production, since the image bytes are embedded in the
 * request rather than fetched by Workers AI from a URL it may not reach.
 *
 * Downscaling client-side keeps the request small so the network hop
 * doesn't hide how fast the model itself responds.
 */

const MAX_DIMENSION = 1024
const JPEG_QUALITY = 0.85

export type LoadedImage = {
  dataUrl: string
  width: number
  height: number
}

async function bitmapToDataUrl(bitmap: ImageBitmap): Promise<LoadedImage> {
  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
  )
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas not supported")
  ctx.drawImage(bitmap, 0, 0, width, height)

  const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY)
  return { dataUrl, width, height }
}

/** Downscale an uploaded/dropped file to a JPEG data URI. */
export async function fileToImage(file: Blob): Promise<LoadedImage> {
  const bitmap = await createImageBitmap(file)
  try {
    return await bitmapToDataUrl(bitmap)
  } finally {
    bitmap.close()
  }
}

/** Fetch a same-origin sample image and downscale it to a JPEG data URI. */
export async function urlToImage(url: string): Promise<LoadedImage> {
  const res = await fetch(url)
  const blob = await res.blob()
  return fileToImage(blob)
}

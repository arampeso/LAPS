// Instagram accepts JPEG between 4:5 and 1.91:1 with a width of up to 1440 pixels.
const MAX_WIDTH = 1440
const MIN_RATIO = 4 / 5
const MAX_RATIO = 1.91

/** The size of the picture and of the white area around it that keeps the allowed format. */
export function fitImage(width: number, height: number) {
  const ratio = width / height
  const allowed = Math.min(Math.max(ratio, MIN_RATIO), MAX_RATIO)
  const areaWidth = ratio < allowed ? height * allowed : width
  const areaHeight = ratio > allowed ? width / allowed : height
  // Never larger than the original.
  const scale = Math.min(1, MAX_WIDTH / areaWidth)
  return {
    areaWidth: Math.round(areaWidth * scale),
    areaHeight: Math.round(areaHeight * scale),
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  }
}

/** Turns any image the browser can show into a JPEG that Instagram accepts. */
export async function prepareImage(file: File): Promise<File> {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error('Dieses Bild lässt sich nicht öffnen. Möglich sind JPEG, PNG und WebP.')
  })
  const size = fitImage(picture.width, picture.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.areaWidth
  canvas.height = size.areaHeight
  const context = canvas.getContext('2d')!
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(
    picture,
    Math.round((size.areaWidth - size.width) / 2),
    Math.round((size.areaHeight - size.height) / 2),
    size.width,
    size.height,
  )
  picture.close()
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.88),
  )
  if (!blob) throw new Error('Dieses Bild lässt sich nicht umwandeln.')
  return new File([blob], 'bild.jpg', { type: 'image/jpeg' })
}

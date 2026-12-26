// A photo or a screenshot of a question, made no larger than reading it needs. Drawing it again also drops what a phone
// writes into a photo, such as where it was taken.
const LONGEST = 2400

export class PictureProblem extends Error {}

async function read(file: Blob): Promise<{ picture: CanvasImageSource; w: number; h: number; done: () => void }> {
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw new PictureProblem('This browser could not open that picture. Try a screenshot of it.')
  }
  return { picture: image, w: image.naturalWidth, h: image.naturalHeight, done: () => URL.revokeObjectURL(url) }
}

export async function readyPicture(file: File): Promise<Blob> {
  if (file.type === 'application/pdf') throw new PictureProblem('A PDF does not fit here yet. Take a screenshot of the question and add that.')
  if (file.type && !file.type.startsWith('image/')) throw new PictureProblem('That is not a picture. Add a photo or a screenshot.')
  const { picture, w, h, done } = await read(file)
  try {
    const less = Math.min(1, LONGEST / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * less))
    canvas.height = Math.max(1, Math.round(h * less))
    const at = canvas.getContext('2d')
    if (!at) throw new PictureProblem('This browser could not open that picture. Try a screenshot of it.')
    at.fillStyle = '#fff'
    at.fillRect(0, 0, canvas.width, canvas.height)
    at.drawImage(picture, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88))
    if (!blob) throw new PictureProblem('This browser could not open that picture. Try a screenshot of it.')
    return blob
  } finally {
    done()
  }
}

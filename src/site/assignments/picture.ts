// A photo or a screenshot of a question, made no larger than reading it needs. Drawing it again also drops what a phone
// writes into a photo, such as where it was taken.
const LONGEST = 2400

export class PictureProblem extends Error {}
const REFUSED = 'This browser could not open that picture. Try a screenshot of it.'

async function read(file: Blob): Promise<{ picture: CanvasImageSource; w: number; h: number; done: () => void }> {
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw new PictureProblem(REFUSED)
  }
  return { picture: image, w: image.naturalWidth, h: image.naturalHeight, done: () => URL.revokeObjectURL(url) }
}

async function drawn(file: Blob, less: (w: number, h: number) => number, turn: boolean): Promise<Blob> {
  const { picture, w, h, done } = await read(file)
  try {
    const by = less(w, h)
    const [wide, high] = [Math.max(1, Math.round(w * by)), Math.max(1, Math.round(h * by))]
    const canvas = document.createElement('canvas')
    canvas.width = turn ? high : wide
    canvas.height = turn ? wide : high
    const at = canvas.getContext('2d')
    if (!at) throw new PictureProblem(REFUSED)
    at.fillStyle = '#fff'
    at.fillRect(0, 0, canvas.width, canvas.height)
    if (turn) {
      at.translate(high, 0)
      at.rotate(Math.PI / 2)
    }
    at.drawImage(picture, 0, 0, wide, high)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) throw new PictureProblem(REFUSED)
    return blob
  } finally {
    done()
  }
}

export async function readyPicture(file: File): Promise<Blob> {
  if (file.type === 'application/pdf') throw new PictureProblem('A PDF does not fit here yet. Take a screenshot of the question and add that.')
  if (file.type && !file.type.startsWith('image/')) throw new PictureProblem('That is not a picture. Add a photo or a screenshot.')
  return drawn(file, (w, h) => Math.min(1, LONGEST / Math.max(w, h)), false)
}

/** The picture turned once to the right. */
export const turnPicture = (blob: Blob): Promise<Blob> => drawn(blob, () => 1, true)

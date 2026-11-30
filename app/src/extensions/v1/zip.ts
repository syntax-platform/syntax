// Reads a .syntax package (a ZIP) from its central directory over Blob.slice (spec 05 section 3.5).
// Stored entries (media) become Blob slices with no copy; deflated entries (code, text) are
// inflated one at a time with the browser's DecompressionStream. Memory stays near the size of
// the largest text file instead of the whole package.

export class ZipError extends Error {
  readonly reason: 'not-zip' | 'unsupported' | 'corrupt'
  constructor(message: string, reason: 'not-zip' | 'unsupported' | 'corrupt') {
    super(message)
    this.name = 'ZipError'
    this.reason = reason
  }
}

export interface ZipEntry {
  path: string
  method: 0 | 8
  compressedSize: number
  size: number
  crc: number
  dataEnd: number
  /** Offset of the local file header. */
  offset: number
}

const EOCD = 0x06054b50
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50
const ZIP64_LOCATOR = 0x07064b50
const ZIP64_EOCD = 0x06064b50

async function bytes(blob: Blob, start: number, end: number): Promise<DataView> {
  const buffer = await blob.slice(start, end).arrayBuffer()
  return new DataView(buffer)
}

/** Lists the entries without reading any file data. */
export async function readZipEntries(file: Blob): Promise<ZipEntry[]> {
  if (file.size < 22) throw new ZipError('The file is too small to be a ZIP archive.', 'not-zip')
  // The end-of-central-directory record is in the last 22 + 65535 bytes (comment may follow it).
  const tailStart = Math.max(0, file.size - 22 - 0xffff)
  const tail = await bytes(file, tailStart, file.size)
  let eocd = -1
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === EOCD && i + 22 + tail.getUint16(i + 20, true) === tail.byteLength) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new ZipError('No ZIP directory was found.', 'not-zip')
  let count = tail.getUint16(eocd + 10, true)
  let dirSize = tail.getUint32(eocd + 12, true)
  let dirOffset = tail.getUint32(eocd + 16, true)

  let directoryEnd = tailStart + eocd

  // ZIP64: the classic fields are saturated and a locator sits just before the record.
  if ((count === 0xffff || dirOffset === 0xffffffff) && eocd >= 20 && tail.getUint32(eocd - 20, true) === ZIP64_LOCATOR) {
    const zip64Offset = Number(tail.getBigUint64(eocd - 20 + 8, true))
    directoryEnd = zip64Offset
    if (!Number.isSafeInteger(zip64Offset) || zip64Offset + 56 > tailStart + eocd - 20) {
      throw new ZipError('The ZIP64 directory record is damaged.', 'corrupt')
    }
    const record = await bytes(file, zip64Offset, zip64Offset + 56)
    if (record.getUint32(0, true) !== ZIP64_EOCD) throw new ZipError('The ZIP64 directory record is damaged.', 'corrupt')
    count = Number(record.getBigUint64(32, true))
    dirSize = Number(record.getBigUint64(40, true))
    dirOffset = Number(record.getBigUint64(48, true))
  }
  if (!Number.isSafeInteger(dirOffset + dirSize) || !Number.isSafeInteger(count) || dirOffset + dirSize > directoryEnd) throw new ZipError('The ZIP directory points past the end of the file.', 'corrupt')

  const dir = await bytes(file, dirOffset, dirOffset + dirSize)
  const decoder = new TextDecoder('utf-8', { fatal: false })
  const entries: ZipEntry[] = []
  let at = 0
  for (let i = 0; i < count; i++) {
    if (at + 46 > dir.byteLength || dir.getUint32(at, true) !== CENTRAL) throw new ZipError('The ZIP directory is damaged.', 'corrupt')
    const flags = dir.getUint16(at + 8, true)
    const method = dir.getUint16(at + 10, true)
    const crc = dir.getUint32(at + 16, true)
    let compressedSize = dir.getUint32(at + 20, true)
    let size = dir.getUint32(at + 24, true)
    const nameLength = dir.getUint16(at + 28, true)
    const extraLength = dir.getUint16(at + 30, true)
    const commentLength = dir.getUint16(at + 32, true)
    let offset = dir.getUint32(at + 42, true)
    if (at + 46 + nameLength + extraLength + commentLength > dir.byteLength) throw new ZipError('The ZIP directory is damaged.', 'corrupt')
    const path = decoder.decode(new Uint8Array(dir.buffer, dir.byteOffset + at + 46, nameLength))
    // ZIP64 sizes and offset live in the extra field when the classic ones are saturated.
    let extra = at + 46 + nameLength
    const extraEnd = extra + extraLength
    while (extra + 4 <= extraEnd) {
      const id = dir.getUint16(extra, true)
      const length = dir.getUint16(extra + 2, true)
      if (extra + 4 + length > extraEnd) throw new ZipError('The ZIP directory is damaged.', 'corrupt')
      if (id === 0x0001) {
        const needed = [size, compressedSize, offset].filter(value => value === 0xffffffff).length * 8
        if (length < needed) throw new ZipError('The ZIP64 directory record is damaged.', 'corrupt')
        let field = extra + 4
        if (size === 0xffffffff) { size = Number(dir.getBigUint64(field, true)); field += 8 }
        if (compressedSize === 0xffffffff) { compressedSize = Number(dir.getBigUint64(field, true)); field += 8 }
        if (offset === 0xffffffff) offset = Number(dir.getBigUint64(field, true))
      }
      extra += 4 + length
    }
    at = extraEnd + commentLength
    if (flags & 0x1) throw new ZipError(`"${path}" is encrypted.`, 'unsupported')
    if (path.endsWith('/')) continue
    if (method !== 0 && method !== 8) throw new ZipError(`"${path}" uses an unsupported compression method (${method}).`, 'unsupported')
    if (!Number.isSafeInteger(size) || !Number.isSafeInteger(offset + 30 + compressedSize) || offset + 30 + compressedSize > dirOffset) {
      throw new ZipError(`The ZIP member "${path}" is outside the file data.`, 'corrupt')
    }
    entries.push({ path, method, compressedSize, size, offset, crc, dataEnd: dirOffset })
  }
  return entries
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ (byte & 1 ? 0xedb88320 : 0)
  return byte
})

async function crc32(blob: Blob): Promise<number> {
  const reader = blob.stream().getReader()
  let crc = 0xffffffff
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return (crc ^ 0xffffffff) >>> 0
      for (const byte of value) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff]
    }
  } finally {
    reader.releaseLock()
  }
}

/** The entry's contents as a Blob: a slice for stored entries, inflated for deflated ones. */
export async function readZipEntry(file: Blob, entry: ZipEntry, type = ''): Promise<Blob> {
  const header = await bytes(file, entry.offset, entry.offset + 30)
  if (header.byteLength !== 30 || header.getUint32(0, true) !== LOCAL || header.getUint16(8, true) !== entry.method) {
    throw new ZipError(`The local header of "${entry.path}" is damaged.`, 'corrupt')
  }
  const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true)
  const end = start + entry.compressedSize
  if (end > entry.dataEnd || end > file.size) throw new ZipError(`The ZIP member "${entry.path}" is outside the file data.`, 'corrupt')
  const raw = file.slice(start, end, entry.method === 0 ? type : '')
  let unpacked = raw
  if (entry.method === 8) {
    try {
      unpacked = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()
    } catch {
      throw new ZipError(`"${entry.path}" could not be unpacked.`, 'corrupt')
    }
  }
  if (unpacked.size !== entry.size) throw new ZipError(`"${entry.path}" did not unpack to its recorded size.`, 'corrupt')
  if (await crc32(unpacked) !== entry.crc) throw new ZipError(`"${entry.path}" did not match its recorded checksum.`, 'corrupt')
  return entry.method === 8 && type ? new Blob([unpacked], { type }) : unpacked
}

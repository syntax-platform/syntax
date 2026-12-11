import { PRO_UPLOAD_BYTES } from '../shared/billing.ts'

const MB = 1024 * 1024

export function uploadCap() {
  const bytes = PRO_UPLOAD_BYTES
  return {
    bytes,
    message: (size: number) => `file is ${(size / MB).toFixed(1)} MB. The limit is ${bytes / MB} MB`,
    exceeded: `file exceeds the ${bytes / MB} MB limit`,
  }
}

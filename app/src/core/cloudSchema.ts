import { z } from 'zod'
import { CourseRecordSchema } from './courseRecord.ts'

export const CloudExtensionEntrySchema = z.object({
  id: z.string().min(3).max(64),
  manifestUrl: z
    .string()
    .url()
    .max(320)
    .refine(u => u.startsWith('https://') || u.startsWith('http://')),
  enabled: z.boolean(),
})

export type CloudExtensionEntry = z.infer<typeof CloudExtensionEntrySchema>

/**
 * Account snapshot the sync collects and merges, stored as
 * `user.unsafeMetadata.syntaxCloudV1`.
 *
 * Clerk metadata is 8 KB for public, private, and unsafe metadata together.
 * This write stays under 7,200 bytes. Courses that fit are part of that write.
 * A 38,869-byte lesson does not fit, and it is left off rather than compressed.
 */
export const SyntaxCloudPayloadSchema = z.object({
  v: z.literal(1),
  updatedAt: z.string(),
  theme: z.enum(['light', 'dark']).optional(),
  soundOn: z.boolean().optional(),
  prefs: z
    .object({
      onboarded: z.boolean().optional(),
      logoClickTarget: z.enum(['library', 'home']).optional(),
      navStyle: z.enum(['underline', 'pill']).optional(),
      semaShape: z.string().max(32).optional(),
      semaTail: z.string().max(32).optional(),
      semaExpression: z.string().max(32).optional(),
    })
    .optional(),
  extensions: z.array(CloudExtensionEntrySchema).max(30).optional(),
  extensionSettings: z
    .record(
      z.string().max(64),
      z.record(
        z.string().max(64),
        z.union([z.boolean(), z.string().max(240), z.number().finite()]),
      ),
    )
    .optional(),
  /** Course records for this account. Included when the write stays under 7,200 bytes. */
  courses: z.array(CourseRecordSchema).optional(),
})

export type SyntaxCloudPayload = z.infer<typeof SyntaxCloudPayloadSchema>

/** Safe size for `syntaxCloudV1`. Clerk's metadata ceiling is 8 KB in total. */
export const CLERK_PREFS_PAYLOAD_LIMIT = 7200

/**
 * The object `pushCloudSnapshotToClerk` stores at `syntaxCloudV1`.
 * Courses stay on it when they fit. A course over the limit is left off.
 * Screen text is not shortened.
 */
export function clerkPrefsPayload(payload: SyntaxCloudPayload): SyntaxCloudPayload {
  if (!payload.courses?.length) return payload
  if (JSON.stringify(payload).length <= CLERK_PREFS_PAYLOAD_LIMIT) return payload
  const { courses: _courses, ...prefs } = payload
  return prefs
}

export function extractRemoteCloudPayload(
  unsafeMetadata: Record<string, unknown> | null | undefined,
): SyntaxCloudPayload | null {
  if (!unsafeMetadata || typeof unsafeMetadata !== 'object') return null
  const raw = unsafeMetadata.syntaxCloudV1
  const parsed = SyntaxCloudPayloadSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

/** Fingerprint ignoring `updatedAt` so identical snapshots don't spam Clerk API writes. */
export function fingerprintCloudPayload(payload: SyntaxCloudPayload): string {
  const { updatedAt: _ignored, ...rest } = payload
  return JSON.stringify(rest)
}

import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { applySyntaxBackup, finishBackupRestore, parseSyntaxBackup } from '../core/storage/deviceBackup'
import { Button } from '../ui/action'
import { ConfirmDialog } from '../ui/dialog'

const BAD_FILE = "This file isn't a Syntax backup. Choose another file."
const DID_NOT_FIT = "This backup didn't fit on this device. Nothing was changed."

/**
 * Map: "Restore from a backup" on Profile. The file is read first. A backup
 * that is ours opens one question before it replaces what is saved here.
 */
export function RestoreBackupButton({ onNotice }: { onNotice?: (message: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const readToken = useRef(0)
  const [pending, setPending] = useState<Record<string, string> | null>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        tabIndex={-1}
        aria-hidden="true"
        className="sx-profile-restore-file"
        data-testid="profile-restore-file"
        onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          const token = readToken.current + 1
          readToken.current = token
          void file.text().then(
            text => {
              if (token !== readToken.current) return
              const parsed = parseSyntaxBackup(text)
              if (!parsed) {
                onNotice?.(BAD_FILE)
                return
              }
              setPending(parsed.data)
            },
            () => {
              if (token !== readToken.current) return
              onNotice?.(BAD_FILE)
            },
          )
        }}
      />
      <Button
        variant="outline"
        size="compact"
        data-testid="profile-restore-backup"
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={15} strokeWidth={2} aria-hidden="true" />
        <span>Restore from a Backup</span>
      </Button>
      <ConfirmDialog
        open={pending !== null}
        title="Restore a Backup?"
        body="This replaces what is saved on this device."
        confirmLabel="Restore"
        onConfirm={() => {
          const data = pending
          setPending(null)
          if (!data) return
          if (!applySyntaxBackup(data)) {
            onNotice?.(DID_NOT_FIT)
            return
          }
          finishBackupRestore(Object.keys(data).length)
        }}
        onCancel={() => {
          readToken.current += 1
          setPending(null)
        }}
        testId="profile-restore-dialog"
      />
    </>
  )
}

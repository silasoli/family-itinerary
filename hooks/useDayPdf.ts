import { File, Paths } from 'expo-file-system'
import { startActivityAsync } from 'expo-intent-launcher'
import { isAvailableAsync, shareAsync } from 'expo-sharing'
import { useState } from 'react'

import { getApiErrorMessages } from '@/lib/api-error'
import { apiGetDayPdf } from '@/services/pdf.service'

type Action = 'open' | 'share'

const NO_PDF_APP =
  'Nenhum aplicativo deste celular abre PDF. Use “Compartilhar” para mandar pelo WhatsApp ou por e-mail.'
const NO_SHARE = 'Este celular não deixou compartilhar o arquivo.'

// FLAG_GRANT_READ_URI_PERMISSION: lets the PDF app read the file the app
// saved, only for as long as it shows it.
const GRANT_READ = 1

// The PDF is asked again each time: an appointment may have changed since.
// It is kept only in the app's cache, which Android may clear.
async function downloadDayPdf(tripId: string, date: string) {
  const { bytes, fileName } = await apiGetDayPdf(tripId, date)
  const file = new File(Paths.cache, fileName)
  file.create({ overwrite: true })
  await file.write(new Uint8Array(bytes))
  return file
}

export function useDayPdf(tripId: string, date: string) {
  const [busy, setBusy] = useState<Action | null>(null)
  const [errors, setErrors] = useState<string[]>([])

  const run = async (action: Action) => {
    setBusy(action)
    setErrors([])
    let file: File
    try {
      file = await downloadDayPdf(tripId, date)
    } catch (err) {
      setErrors(getApiErrorMessages(err))
      setBusy(null)
      return
    }

    try {
      if (action === 'open') {
        await startActivityAsync('android.intent.action.VIEW', {
          data: file.contentUri,
          flags: GRANT_READ,
          type: 'application/pdf',
        })
      } else if (await isAvailableAsync()) {
        await shareAsync(file.uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Compartilhar o roteiro do dia',
        })
      } else {
        setErrors([NO_SHARE])
      }
    } catch {
      setErrors([action === 'open' ? NO_PDF_APP : NO_SHARE])
    } finally {
      setBusy(null)
    }
  }

  return {
    busy,
    errors,
    open: () => run('open'),
    share: () => run('share'),
  }
}

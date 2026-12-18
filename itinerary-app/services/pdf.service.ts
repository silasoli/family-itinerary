import api from './api'

export type DayPdf = {
  bytes: ArrayBuffer
  fileName: string
}

// "attachment; filename="roteiro-salvador-2026-12-20.pdf""
function fileNameFrom(disposition: unknown, date: string) {
  const match =
    typeof disposition === 'string'
      ? /filename="?([^";]+)"?/.exec(disposition)
      : null
  return match?.[1] ?? `roteiro-${date}.pdf`
}

export async function apiGetDayPdf(
  tripId: string,
  date: string,
): Promise<DayPdf> {
  const { data, headers } = await api.get<ArrayBuffer>(`/trips/${tripId}/pdf`, {
    params: { date },
    responseType: 'arraybuffer',
  })
  return {
    bytes: data,
    fileName: fileNameFrom(headers['content-disposition'], date),
  }
}

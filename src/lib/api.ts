/** Cliente HTTP mínimo para hablar con /api. Envía cookies (sesión del panel). */

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch('/api' + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  })
  const isJson = res.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await res.json() : null
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Error ${res.status}`)
  }
  return data as T
}

/**
 * Sube una imagen desde el panel y devuelve su URL definitiva.
 * El archivo viaja como cuerpo crudo (sin multipart); el servidor lo guarda en
 * Vercel Blob —o en public/uploads en desarrollo— y responde { url }.
 */
/** Lado mayor máximo de una imagen subida desde el panel: de sobra para una portada. */
const MAX_SIDE = 2560
/** Por debajo de este peso, y sin pasarse de MAX_SIDE, la imagen se sube tal cual. */
const KEEP_BELOW = 1.5 * 1024 * 1024

/**
 * Achica y recomprime la imagen en el navegador antes de subirla. Vercel corta
 * en 4,5 MB el cuerpo de las funciones, así que una foto grande nunca llegaría
 * al servidor; además una portada liviana carga más rápido. Los GIF se dejan
 * intactos (perderían la animación) y si algo falla se sube el original.
 */
async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= KEEP_BELOW) {
      bitmap.close()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' })
  } catch {
    return file
  }
}

async function upload(original: File): Promise<string> {
  const file = await shrink(original)
  const res = await fetch(`/api/admin/uploads?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  })
  const data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Error ${res.status}`)
  return (data as { url: string }).url
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  upload,
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}

/** Erreur prévue : son message est montré tel quel à l'utilisateur. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

const MAX_BODY = 1_000_000

export async function readJson<T>(request: Request): Promise<T> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) throw new HttpError(413, 'Envoi trop gros.')
  const text = await request.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'Envoi trop gros.')
  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpError(400, 'Requête illisible.')
  }
}

/** Objet JSON ordinaire, ou erreur 400. */
export function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new HttpError(400, 'Requête illisible.')
  return value as Record<string, unknown>
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`/api/${path.replace(/^\//, '')}`, {
      ...init,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch (cause) {
    if (init.signal?.aborted) throw cause;
    throw new ApiError('No se pudo conectar con el servidor de inventario.', 0);
  }

  const body = await response.json().catch(() => null) as ({ error?: string; code?: string } & T) | null;
  if (!body || typeof body !== 'object') {
    throw new ApiError('La API de inventario no está disponible en esta dirección.', response.status, 'api_unavailable');
  }
  if (!response.ok) {
    throw new ApiError(body.error || `Error del servidor (${response.status})`, response.status, body.code);
  }
  return body;
}

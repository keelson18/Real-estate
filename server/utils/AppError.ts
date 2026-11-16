/**
 * Operational error carrying an HTTP status and a stable, client-safe error code.
 * Only AppError messages are exposed to API consumers.
 */
export class AppError extends Error {
  statusCode: number
  code: string
  expose: boolean

  constructor(message: string, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', expose = true) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    this.expose = expose
  }
}

export const badRequest = (message: string, code = 'BAD_REQUEST') => new AppError(message, 400, code)
export const unauthorized = (message = 'Authentication required', code = 'UNAUTHENTICATED') =>
  new AppError(message, 401, code)
export const forbidden = (message = 'You do not have permission to perform this action', code = 'FORBIDDEN') =>
  new AppError(message, 403, code)
export const notFound = (message = 'Resource not found', code = 'NOT_FOUND') => new AppError(message, 404, code)
export const conflict = (message: string, code = 'CONFLICT') => new AppError(message, 409, code)
export const tooManyRequests = (message: string, code = 'RATE_LIMITED') => new AppError(message, 429, code)

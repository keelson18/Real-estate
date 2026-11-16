import { Request, Response, NextFunction } from 'express'
import { AppError } from '../utils/AppError'

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const isAppError = err instanceof AppError
  const statusCode = isAppError ? err.statusCode : 500
  const isServerError = statusCode >= 500

  if (isServerError) {
    console.error('API error:', err)
  } else {
    console.warn(`${req.method} ${req.originalUrl}: ${err?.message ?? err}`)
  }

  if (res.headersSent) return next(err)

  res.status(statusCode).json({
    success: false,
    error: isAppError
      ? err.message
      : isServerError
        ? 'An unexpected error occurred in the application tier.'
        : err?.message || 'Request could not be processed.',
    code: isAppError ? err.code : isServerError ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_FAILED',
    timestamp: new Date().toISOString(),
  })
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: `API route not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
    timestamp: new Date().toISOString(),
  })
}

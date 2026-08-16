import { Request, Response, NextFunction } from 'express'

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  console.error('[Logic Tier Error]', err)

  const statusCode = err.statusCode || 500
  const message = err.message || 'An unexpected error occurred in the application tier.'

  res.status(statusCode).json({
    success: false,
    error: message,
    code: err.code || 'INTERNAL_SERVER_ERROR',
    timestamp: new Date().toISOString(),
  })
}

import { Request, Response, NextFunction } from 'express';
import { STATUS_CODES } from "../constants/statusCode";

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction): void => {
  console.error('[Error Handler]', err);

  const statusCode = err.statusCode || (res.statusCode !== STATUS_CODES.OK ? res.statusCode : STATUS_CODES.INTERNAL_SERVER_ERROR);
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    errors: err.errors || undefined,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};

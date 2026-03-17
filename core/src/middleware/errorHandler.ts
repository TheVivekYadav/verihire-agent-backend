import { Request, Response, NextFunction } from 'express';
import { Sentry } from '../config/sentry';

export const errorHandler = (
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    console.error('[Error Handler]', {
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        path: req.path,
        method: req.method,
    });

    // Forward unhandled errors to Sentry (skip expected HTTP errors < 500)
    const statusCode: number = err.status || err.statusCode || 500;
    if (statusCode >= 500) {
        Sentry.captureException(err);
    }

    // Clerk auth errors
    if (err.name === 'UnauthorizedError' || err.status === 401) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid or missing authentication token'
        });
    }

    // Validation errors
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            error: 'Validation failed',
            details: err.details || err.message,
        });
    }

    // Default error
    const isProduction = process.env.NODE_ENV === 'production';
    res.status(statusCode).json({
        error: isProduction && statusCode >= 500 ? 'Internal server error' : (err.message || 'Internal server error'),
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
};

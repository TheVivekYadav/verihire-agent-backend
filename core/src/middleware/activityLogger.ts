/**
 * Activity Logger Middleware
 *
 * Logs authenticated user actions to MongoDB `activity_logs` collection.
 * This runs after the response is sent so it never blocks the main request.
 */

import { Request, Response, NextFunction } from 'express';
import { mongoDBService, ActivityEventType } from '../services/mongodb.service';

/**
 * Map HTTP method + path pattern to a human-readable event type.
 */
function resolveEvent(method: string, path: string): ActivityEventType {
    const m = method.toUpperCase();
    const p = path.toLowerCase();

    if (p.includes('/profile/github')) return 'github_link';
    if (p.includes('/profile/linkedin')) return 'linkedin_update';
    if (p.includes('/profile/agent')) return 'profile_update';
    if (p.includes('/profile') && m === 'GET') return 'profile_view';
    if (p.includes('/profile') && (m === 'PUT' || m === 'PATCH')) return 'profile_update';

    if (p.includes('/resume') && m === 'POST') return 'resume_upload';
    if (p.includes('/resume') && m === 'DELETE') return 'resume_delete';

    if (p.includes('/interview/save')) return 'interview_save';
    if (p.includes('/interview') && m === 'DELETE') return 'interview_delete';
    if (p.includes('/interview')) return 'interview_start';

    if (p.includes('/dsa/attempts') && p.includes('/mark-understood')) return 'dsa_mark_understood';
    if (p.includes('/dsa/attempts') && p.includes('/view-solution')) return 'dsa_solution_view';
    if (p.includes('/dsa/attempts') && p.includes('/hint')) return 'dsa_hint_request';
    if (p.includes('/dsa/attempts') && p.includes('/submit')) return 'dsa_pseudo_submit';
    if (p.includes('/dsa/attempts') && m === 'POST') return 'dsa_attempt_start';

    if (p.includes('/admin/users') && p.includes('/role')) return 'admin_role_change';
    if (p.includes('/admin/interview-types') && m === 'POST') return 'admin_type_create';
    if (p.includes('/admin/interview-types') && m === 'PUT') return 'admin_type_update';
    if (p.includes('/admin/interview-types') && m === 'DELETE') return 'admin_type_delete';
    if (p.includes('/admin/knowledge-base') && m === 'POST') return 'admin_kb_add';
    if (p.includes('/admin/knowledge-base') && m === 'DELETE') return 'admin_kb_delete';
    if (p.includes('/admin/interviews') && p.includes('/visibility')) return 'admin_interview_visibility';

    return `${m.toLowerCase()}_${p.replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').slice(0, 40)}`;
}

/**
 * Middleware that records user activity after each authenticated request.
 * Attach this after auth middleware on routes you want to track.
 */
export function activityLogger(req: Request, res: Response, next: NextFunction) {
    // Capture the real end to hook into response finish
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
        res.locals._activityBody = body;
        return originalJson(body);
    };

    res.on('finish', () => {
        const userId = req.auth?.userId || req.agentUserId;
        if (!userId) return; // Only log authenticated requests
        const event = resolveEvent(req.method, req.path);
        const statusCode = res.statusCode;

        // Extract any relevant details from the request for context
        const details: Record<string, unknown> = {};
        if (req.params && Object.keys(req.params).length > 0) {
            details.params = req.params;
        }
        if (req.query && Object.keys(req.query).length > 0) {
            details.query = req.query;
        }

        const log = {
            userId,
            event,
            path: req.originalUrl || req.path,
            method: req.method,
            statusCode,
            details: Object.keys(details).length > 0 ? details : undefined,
            error: statusCode >= 400 ? String(res.locals._activityBody?.error ?? '') : undefined,
            timestamp: new Date(),
            ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket?.remoteAddress,
            userAgent: req.headers['user-agent'],
        };

        // Fire-and-forget – never await in middleware
        mongoDBService.logActivity(log).catch((err) => {
            console.error('[ActivityLogger] Failed to write log:', err);
        });
    });

    next();
}

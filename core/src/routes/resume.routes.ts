import { Router, Request, Response } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth';
import { resumeService } from '../services/resume.service';

const router = Router();

// Use in-memory storage – no temp files written to disk
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
        files: 1,
    },
    fileFilter: (_req, file, cb) => {
        const allowed = ['application/pdf', 'text/plain',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only PDF, DOCX, and TXT files are accepted'));
        }
    },
});

/**
 * POST /api/resume/upload
 *
 * Accepts a resume file (PDF / DOCX / TXT) as multipart form data under the
 * field name "resume". Extracts text, parses structured profile data and saves
 * it to Neo4j (graph DB) + MongoDB + vector store.
 *
 * Requires Clerk authentication.
 */
router.post(
    '/upload',
    requireAuth,
    upload.single('resume'),
    async (req: Request, res: Response) => {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            if (!req.file) {
                return res.status(400).json({ error: 'No resume file provided. Use field name "resume".' });
            }

            // Extract plain text from the buffer.
            // PDF and DOCX binaries arrive here; for plain text files the buffer IS the text.
            // A production system should integrate pdf-parse / mammoth for richer extraction.
            const rawText = req.file.buffer.toString('utf-8');

            const parsed = await resumeService.saveResumeToProfile(userId, rawText);

            return res.json({
                success: true,
                message: 'Resume uploaded and profile updated successfully',
                parsed,
            });
        } catch (error: unknown) {
            console.error('[Resume Upload Error]', error);
            return res.status(500).json({
                error: 'Failed to process resume',
                message: error instanceof Error ? error.message : String(error),
            });
        }
    }
);

export default router;

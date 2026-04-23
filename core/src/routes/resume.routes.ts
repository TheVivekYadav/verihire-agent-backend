import { Router, Request, Response } from 'express';
import multer from 'multer';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { requireAuth } from '../middleware/auth';
import { resumeService } from '../services/resume.service';
import { mongoDBService } from '../services/mongodb.service';
import { vectorService } from '../services/vector.service';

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
 * GET /api/resume
 * Retrieve the user's latest uploaded resume data from MongoDB.
 * Requires: Clerk authentication
 */
router.get('/', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const resume = await mongoDBService.getLatestResume(userId);
        if (!resume) {
            return res.status(404).json({ error: 'No resume found' });
        }

        return res.json({ resume });
    } catch (error: unknown) {
        console.error('[Resume GET Error]', error);
        return res.status(500).json({
            error: 'Failed to retrieve resume',
            message: error instanceof Error ? error.message : String(error),
        });
    }
});

/**
 * POST /api/resume/upload
 *
 * Accepts a resume file (PDF / DOCX / TXT). Extracts text securely via pdf-parse
 * or mammoth. Hands the text string off to the OpenAI parser to convert into a 
 * robust structured profile, then saves to Neo4j, MongoDB, and Qdrant.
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

            let rawText = '';
            const mimetype = req.file.mimetype;

            try {
                if (mimetype === 'application/pdf') {
                    const pdfData = await pdf(req.file.buffer);
                    rawText = pdfData.text;
                } else if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                    const mammothData = await mammoth.extractRawText({ buffer: req.file.buffer });
                    rawText = mammothData.value;
                } else {
                    rawText = req.file.buffer.toString('utf-8');
                }
            } catch (err) {
                console.error('[File parsing error]', err);
                return res.status(400).json({ error: 'Failed to extract text from the uploaded file. The file may be corrupted or password protected.' });
            }

            if (!rawText || rawText.trim().length === 0) {
                return res.status(400).json({ error: 'No readable text could be extracted from this document.' });
            }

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

/**
 * DELETE /api/resume
 * Remove all resume data for the current user from MongoDB.
 * Requires: Clerk authentication
 */
router.delete('/', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const deleted = await mongoDBService.deleteResume(userId);
        if (!deleted) {
            return res.status(404).json({ error: 'No resume found to delete' });
        }

        return res.json({ success: true, message: 'Resume deleted successfully' });
    } catch (error: unknown) {
        console.error('[Resume DELETE Error]', error);
        return res.status(500).json({
            error: 'Failed to delete resume',
            message: error instanceof Error ? error.message : String(error),
        });
    }
});

/**
 * POST /api/resume/ask
 * Ask a question about the user's uploaded resume using vector search.
 * Body: { question: string }
 * Requires: Clerk authentication
 */
router.post('/ask', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { question } = req.body as { question?: string };

        if (!question || question.trim().length === 0) {
            return res.status(400).json({ error: 'question is required in request body' });
        }

        const results = await vectorService.search(question.trim(), 5, {
            must: [{ key: 'userId', value: userId }, { key: 'type', value: 'resume' }],
        });
        const resumeResults = results; // already filtered by Qdrant

        return res.json({
            question,
            results: resumeResults,
        });
    } catch (error: unknown) {
        console.error('[Resume Ask Error]', error);
        return res.status(500).json({
            error: 'Failed to search resume',
            message: error instanceof Error ? error.message : String(error),
        });
    }
});

export default router;

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle,
  FileText,
  Loader2,
  Trash2,
  Upload,
  User,
  Briefcase,
  GraduationCap,
  Code,
  Mail,
  Phone,
  Link as LinkIcon,
} from 'lucide-react';

interface ParsedResume {
  name?: string;
  email?: string;
  phone?: string;
  skills: string[];
  experience: {
    company: string;
    role: string;
    duration: string;
    description: string;
  }[];
  education: {
    institution: string;
    degree: string;
    field: string;
    year: string;
  }[];
  linkedinUrl?: string;
  githubUrl?: string;
  summary?: string;
}

interface ResumeData {
  userId: string;
  rawText: string;
  parsedData: ParsedResume;
  uploadedAt: string;
}

type UploadState = 'idle' | 'uploading' | 'success' | 'error';

export function ResumeSection() {
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchResume = useCallback(async () => {
    try {
      const res = await fetch('/api/resume');
      if (res.ok) {
        const data = await res.json();
        setResume(data.resume as ResumeData);
      } else {
        setResume(null);
      }
    } catch {
      setResume(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResume();
  }, [fetchResume]);

  const handleFile = async (file: File) => {
    const allowed = ['application/pdf', 'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowed.includes(file.type)) {
      setUploadError('Only PDF, DOCX, and TXT files are accepted.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File must be smaller than 5 MB.');
      return;
    }

    setUploadState('uploading');
    setUploadError(null);

    const form = new FormData();
    form.append('resume', file);

    try {
      const res = await fetch('/api/resume/upload', { method: 'POST', body: form });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.message ?? body.error ?? 'Upload failed');
      }
      setUploadState('success');
      await fetchResume();
    } catch (err: unknown) {
      setUploadState('error');
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleDelete = async () => {
    if (!confirm('Delete your resume? This cannot be undone.')) return;
    try {
      await fetch('/api/resume', { method: 'DELETE' });
      setResume(null);
      setUploadState('idle');
    } catch {
      // Silently ignore
    }
  };

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Upload card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-foreground">
          <FileText className="h-5 w-5 text-blue-500" />
          Resume Upload
        </h2>
        <p className="mb-5 text-sm text-muted-foreground">
          Upload your resume (PDF, DOCX, or TXT). We&apos;ll parse it and index it so the AI can
          personalise your interview questions.
        </p>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 transition-colors ${
            dragging
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/50 hover:bg-muted/40'
          }`}
        >
          {uploadState === 'uploading' ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-muted-foreground">Uploading &amp; parsing…</p>
            </>
          ) : uploadState === 'success' ? (
            <>
              <CheckCircle className="h-8 w-8 text-emerald-500" />
              <p className="text-sm font-medium text-emerald-600">Upload successful!</p>
            </>
          ) : (
            <>
              <Upload className="h-8 w-8 text-muted-foreground" />
              <div className="text-center">
                <p className="text-sm font-medium text-foreground">
                  Drop your resume here, or click to browse
                </p>
                <p className="mt-1 text-xs text-muted-foreground">PDF, DOCX, TXT · max 5 MB</p>
              </div>
            </>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.docx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={handleInputChange}
        />

        {uploadError && (
          <p className="mt-3 rounded-lg bg-red-500/10 px-4 py-2 text-sm text-red-600">
            {uploadError}
          </p>
        )}

        {resume && (
          <div className="mt-4 flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-medium text-foreground">Resume on file</span>
              <span className="text-xs text-muted-foreground">
                · Uploaded {new Date(resume.uploadedAt).toLocaleDateString()}
              </span>
            </div>
            <button
              onClick={handleDelete}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-600"
              title="Delete resume"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Parsed data card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
          <User className="h-5 w-5 text-purple-500" />
          Parsed Profile
        </h2>

        {!resume ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg bg-muted/40">
            <FileText className="h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">Upload a resume to see the parsed data</p>
          </div>
        ) : (
          <div className="space-y-5 overflow-y-auto">
            {/* Basic info */}
            <div className="space-y-1.5">
              {resume.parsedData.name && (
                <h3 className="text-xl font-bold text-foreground">{resume.parsedData.name}</h3>
              )}
              <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                {resume.parsedData.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    {resume.parsedData.email}
                  </span>
                )}
                {resume.parsedData.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {resume.parsedData.phone}
                  </span>
                )}
                {resume.parsedData.githubUrl && (
                  <a
                    href={resume.parsedData.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 hover:text-foreground"
                  >
                    <LinkIcon className="h-3.5 w-3.5" />
                    GitHub
                  </a>
                )}
              </div>
              {resume.parsedData.summary && (
                <p className="text-sm text-muted-foreground">{resume.parsedData.summary}</p>
              )}
            </div>

            {/* Skills */}
            {resume.parsedData.skills.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Code className="h-4 w-4 text-blue-500" />
                  Skills
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {resume.parsedData.skills.map((skill, i) => (
                    <span
                      key={i}
                      className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Experience */}
            {resume.parsedData.experience.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Briefcase className="h-4 w-4 text-emerald-500" />
                  Experience
                </h4>
                <ul className="space-y-2">
                  {resume.parsedData.experience.map((exp, i) => (
                    <li key={i} className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
                      <p className="font-medium text-foreground">{exp.role}</p>
                      <p className="text-muted-foreground">{exp.company}</p>
                      {exp.duration && (
                        <p className="text-xs text-muted-foreground/70">{exp.duration}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Education */}
            {resume.parsedData.education.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <GraduationCap className="h-4 w-4 text-amber-500" />
                  Education
                </h4>
                <ul className="space-y-2">
                  {resume.parsedData.education.map((edu, i) => (
                    <li key={i} className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
                      <p className="font-medium text-foreground">{edu.degree} in {edu.field}</p>
                      <p className="text-muted-foreground">{edu.institution}</p>
                      {edu.year && (
                        <p className="text-xs text-muted-foreground/70">{edu.year}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

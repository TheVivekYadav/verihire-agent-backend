import { getMongoDB } from '../config/mongodb';
import { ObjectId } from 'mongodb';
import OpenAI from 'openai';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ParsedFunction {
  name: string;
  signature: string;
  startLine: number;
  endLine: number;
  docstring?: string;
  /** Rough cyclomatic complexity estimate (if/else/for/while/switch branches + 1) */
  complexity: number;
  isAsync: boolean;
  isExported: boolean;
}

export interface ParsedClass {
  name: string;
  methods: string[];
  baseClasses: string[];
  startLine: number;
}

export interface ParsedFile {
  path: string;
  language: 'typescript' | 'javascript' | 'python' | 'other';
  functions: ParsedFunction[];
  classes: ParsedClass[];
  imports: string[];
  linesOfCode: number;
  /** Estimated complexity of the whole file */
  totalComplexity: number;
}

export interface ProjectAnalysis {
  _id?: ObjectId;
  userId: string;
  owner: string;
  repo: string;
  repoUrl: string;
  analyzedAt: Date;
  languages: string[];
  description: string;
  /** Total functions across all files */
  totalFunctions: number;
  /** Total files analyzed */
  totalFiles: number;
  files: ParsedFile[];
  /** AI-generated architecture summary */
  architectureSummary: string;
  /** Suggested interview focus areas */
  interviewTopics: string[];
  /** AI-generated sample interview questions tied to specific functions */
  sampleQuestions: {
    file: string;
    functionName: string;
    question: string;
    difficulty: 'easy' | 'medium' | 'hard';
  }[];
  status: 'analyzing' | 'done' | 'error';
  errorMessage?: string;
}

// ─── Language patterns ────────────────────────────────────────────────────────

/** Files to skip during analysis */
const SKIP_PATTERNS = [
  /node_modules/, /\.git/, /dist\//, /build\//, /\.next\//, /coverage\//,
  /\.min\.js$/, /\.test\.(ts|tsx|js)$/, /\.spec\.(ts|tsx|js)$/,
  /package-lock\.json/, /yarn\.lock/, /pnpm-lock\.yaml/,
];

const MAX_FILES = 40;
const MAX_FILE_BYTES = 80_000; // skip files >80KB

function shouldSkip(path: string): boolean {
  return SKIP_PATTERNS.some((p) => p.test(path));
}

function detectLanguage(path: string): ParsedFile['language'] {
  if (path.endsWith('.ts') || path.endsWith('.tsx')) return 'typescript';
  if (path.endsWith('.js') || path.endsWith('.jsx') || path.endsWith('.mjs')) return 'javascript';
  if (path.endsWith('.py')) return 'python';
  return 'other';
}

// ─── Heuristic parsers ────────────────────────────────────────────────────────

function parseTypeScriptFunctions(content: string): ParsedFunction[] {
  const fns: ParsedFunction[] = [];
  const lines = content.split('\n');

  // Patterns: exported/async function, arrow functions assigned to const/export const
  const funcRegex = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*(\([^)]*\))[^{]*/;
  const arrowRegex = /^(?:export\s+)?(?:const|let)\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*(?::\s*[^=]+)?\s*=>/;
  const methodRegex = /^\s+(?:async\s+)?(\w+)\s*\([^)]*\)\s*(?::\s*\w[\w<>,\s|]*)?(?:\s*\{|$)/;

  lines.forEach((line, i) => {
    const trimmed = line.trimStart();
    let match = funcRegex.exec(trimmed) ?? arrowRegex.exec(trimmed);

    if (match) {
      const name = match[1];
      const signature = line.trim().slice(0, 120);
      const complexity = estimateComplexity(lines, i, 60);
      const docstring = extractDocstring(lines, i, 'ts');
      fns.push({
        name,
        signature,
        startLine: i + 1,
        endLine: i + 1,
        docstring,
        complexity,
        isAsync: line.includes('async'),
        isExported: line.trim().startsWith('export'),
      });
    }
  });

  return fns.slice(0, 60);
}

function parsePythonFunctions(content: string): ParsedFunction[] {
  const fns: ParsedFunction[] = [];
  const lines = content.split('\n');

  lines.forEach((line, i) => {
    const match = /^(\s*)(?:async\s+)?def\s+(\w+)\s*\(([^)]*)\)/.exec(line);
    if (match) {
      const indentLen = match[1].length;
      const name = match[2];
      const signature = line.trim().slice(0, 120);
      const complexity = estimateComplexity(lines, i, 40);
      const docstring = extractDocstring(lines, i, 'py');
      fns.push({
        name,
        signature: `def ${name}(${match[3]})`,
        startLine: i + 1,
        endLine: i + 1,
        docstring,
        complexity,
        isAsync: line.includes('async def'),
        isExported: indentLen === 0 && !name.startsWith('_'),
      });
    }
  });

  return fns.slice(0, 60);
}

function parseClasses(content: string, lang: string): ParsedClass[] {
  const classes: ParsedClass[] = [];
  const lines = content.split('\n');

  if (lang === 'python') {
    lines.forEach((line, i) => {
      const m = /^class\s+(\w+)(?:\(([^)]+)\))?/.exec(line);
      if (m) {
        const methods = extractMethodsBelow(lines, i, 'py');
        classes.push({ name: m[1], methods, baseClasses: m[2] ? m[2].split(',').map((s) => s.trim()) : [], startLine: i + 1 });
      }
    });
  } else {
    lines.forEach((line, i) => {
      const m = /(?:export\s+)?(?:abstract\s+)?class\s+(\w+)(?:\s+extends\s+(\w+))?/.exec(line);
      if (m) {
        const methods = extractMethodsBelow(lines, i, 'ts');
        classes.push({ name: m[1], methods, baseClasses: m[2] ? [m[2]] : [], startLine: i + 1 });
      }
    });
  }

  return classes.slice(0, 20);
}

function extractMethodsBelow(lines: string[], classLine: number, lang: string): string[] {
  const methods: string[] = [];
  const limit = Math.min(classLine + 80, lines.length);
  const methodRe = lang === 'py'
    ? /^\s{4,}(?:async\s+)?def\s+(\w+)/
    : /^\s+(?:async\s+)?(?:public|private|protected|static)?\s*(\w+)\s*\(/;

  for (let i = classLine + 1; i < limit; i++) {
    const m = methodRe.exec(lines[i]);
    if (m && m[1] !== 'constructor') methods.push(m[1]);
  }
  return methods.slice(0, 15);
}

function extractImports(content: string, lang: string): string[] {
  const imports: string[] = [];
  const lines = content.split('\n');

  if (lang === 'py') {
    lines.slice(0, 50).forEach((l) => {
      const m = /^(?:import|from)\s+([\w.]+)/.exec(l);
      if (m) imports.push(m[1]);
    });
  } else {
    lines.slice(0, 50).forEach((l) => {
      const m = /from\s+['"]([^'"]+)['"]/.exec(l);
      if (m) imports.push(m[1]);
    });
  }

  return [...new Set(imports)].slice(0, 20);
}

function extractDocstring(lines: string[], fnLine: number, lang: string): string | undefined {
  if (lang === 'py') {
    const next = lines[fnLine + 1]?.trim();
    if (next?.startsWith('"""') || next?.startsWith("'''")) {
      return next.replace(/['"]{3}/g, '').trim().slice(0, 200);
    }
  } else {
    // JSDoc above the function
    let i = fnLine - 1;
    while (i >= 0 && lines[i].trim().startsWith('*')) i--;
    if (lines[i]?.trim().startsWith('/**')) {
      return lines.slice(i, fnLine).map((l) => l.replace(/^\s*\*\s?/, '')).join(' ').trim().slice(0, 200);
    }
  }
  return undefined;
}

function estimateComplexity(lines: string[], startLine: number, scanLines: number): number {
  let complexity = 1;
  const end = Math.min(startLine + scanLines, lines.length);
  const branchRe = /\b(if|else\s+if|elif|for|while|switch|catch|&&|\|\|)\b/g;
  for (let i = startLine; i < end; i++) {
    const matches = lines[i].match(branchRe);
    if (matches) complexity += matches.length;
  }
  return Math.min(complexity, 20);
}

function parseFile(path: string, content: string): ParsedFile {
  const lang = detectLanguage(path);
  const lines = content.split('\n');
  const linesOfCode = lines.filter((l) => l.trim() && !l.trim().startsWith('//')).length;

  const functions = lang === 'python'
    ? parsePythonFunctions(content)
    : (lang !== 'other' ? parseTypeScriptFunctions(content) : []);

  const classes = lang !== 'other' ? parseClasses(content, lang === 'python' ? 'py' : 'ts') : [];
  const imports = extractImports(content, lang === 'python' ? 'py' : 'ts');
  const totalComplexity = functions.reduce((s, f) => s + f.complexity, 0);

  return { path, language: lang, functions, classes, imports, linesOfCode, totalComplexity };
}

// ─── GitHub file fetcher ──────────────────────────────────────────────────────

async function fetchRepoFiles(
  owner: string,
  repo: string,
  token?: string,
): Promise<{ path: string; content: string }[]> {
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'VeriHire-AST-Analyzer',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const baseUrl = `https://api.github.com/repos/${owner}/${repo}`;

  // Get the default branch
  const repoRes = await fetch(baseUrl, { headers });
  if (!repoRes.ok) throw new Error(`GitHub repo not found: ${repoRes.statusText}`);
  const repoData = await repoRes.json() as { default_branch: string };
  const branch = repoData.default_branch ?? 'main';

  // Get the full tree
  const treeRes = await fetch(`${baseUrl}/git/trees/${branch}?recursive=1`, { headers });
  if (!treeRes.ok) throw new Error(`Failed to fetch tree: ${treeRes.statusText}`);
  const treeData = await treeRes.json() as { tree: { path: string; type: string; size?: number }[] };

  const sourceFiles = (treeData.tree ?? [])
    .filter((f) => f.type === 'blob' && !shouldSkip(f.path) && detectLanguage(f.path) !== 'other')
    .filter((f) => (f.size ?? 0) < MAX_FILE_BYTES)
    .slice(0, MAX_FILES);

  // Fetch file contents (concurrently, max 10 at a time)
  const results: { path: string; content: string }[] = [];
  for (let i = 0; i < sourceFiles.length; i += 10) {
    const batch = sourceFiles.slice(i, i + 10);
    const fetched = await Promise.all(
      batch.map(async (f) => {
        const res = await fetch(`${baseUrl}/contents/${f.path}?ref=${branch}`, { headers });
        if (!res.ok) return null;
        const data = await res.json() as { content?: string; encoding?: string };
        if (!data.content || data.encoding !== 'base64') return null;
        const content = Buffer.from(data.content, 'base64').toString('utf-8');
        return { path: f.path, content };
      }),
    );
    results.push(...(fetched.filter(Boolean) as { path: string; content: string }[]));
  }

  return results;
}

// ─── AI Summarization ─────────────────────────────────────────────────────────

async function generateAISummary(
  owner: string,
  repo: string,
  files: ParsedFile[],
): Promise<{ architectureSummary: string; interviewTopics: string[]; sampleQuestions: ProjectAnalysis['sampleQuestions'] }> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const filesSummary = files
    .slice(0, 15)
    .map((f) => `${f.path} (${f.linesOfCode} LOC, ${f.functions.length} functions: ${f.functions.slice(0, 5).map((fn) => fn.name).join(', ')})`)
    .join('\n');

  const topFunctions = files
    .flatMap((f) => f.functions.map((fn) => ({ file: f.path, ...fn })))
    .sort((a, b) => b.complexity - a.complexity)
    .slice(0, 10);

  const prompt = `You are a senior engineer reviewing the GitHub repository "${owner}/${repo}".

Files analyzed:
${filesSummary}

Top complex functions:
${topFunctions.map((f) => `- ${f.file}: ${f.name}() complexity=${f.complexity}`).join('\n')}

Respond in JSON:
{
  "architectureSummary": "2-3 sentence summary of the project architecture and patterns used",
  "interviewTopics": ["topic1", "topic2", "topic3", "topic4", "topic5"],
  "sampleQuestions": [
    {"file": "...", "functionName": "...", "question": "...", "difficulty": "easy|medium|hard"},
    ...up to 6 questions
  ]
}`;

  try {
    const res = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      max_tokens: 800,
    });
    const json = JSON.parse(res.choices[0].message.content ?? '{}');
    return {
      architectureSummary: json.architectureSummary ?? 'Analysis not available.',
      interviewTopics: json.interviewTopics ?? [],
      sampleQuestions: json.sampleQuestions ?? [],
    };
  } catch {
    return {
      architectureSummary: `${repo} repository with ${files.length} analyzed source files.`,
      interviewTopics: ['Code architecture', 'Function design', 'Error handling'],
      sampleQuestions: [],
    };
  }
}

// ─── Main Service Class ───────────────────────────────────────────────────────

export class ASTService {
  private get collection() {
    const db = getMongoDB();
    if (!db) throw new Error('MongoDB not connected');
    return db.collection('projects');
  }

  async listProjects(userId: string): Promise<ProjectAnalysis[]> {
    return this.collection
      .find({ userId }, { projection: { files: 0 } }) // exclude heavy files array in list
      .sort({ analyzedAt: -1 })
      .limit(20)
      .toArray() as unknown as ProjectAnalysis[];
  }

  async getProject(userId: string, projectId: string): Promise<ProjectAnalysis | null> {
    return this.collection.findOne({
      _id: new ObjectId(projectId),
      userId,
    }) as unknown as ProjectAnalysis | null;
  }

  async startAnalysis(userId: string, owner: string, repo: string, githubToken?: string): Promise<string> {
    // Create a placeholder record so UI can show "analyzing" state
    const existing = await this.collection.findOne({ userId, owner, repo });
    let projectId: string;

    if (existing) {
      await this.collection.updateOne(
        { _id: existing._id },
        { $set: { status: 'analyzing', analyzedAt: new Date() } },
      );
      projectId = existing._id.toHexString();
    } else {
      const inserted = await this.collection.insertOne({
        userId, owner, repo,
        repoUrl: `https://github.com/${owner}/${repo}`,
        analyzedAt: new Date(),
        status: 'analyzing',
        languages: [], description: '', totalFunctions: 0, totalFiles: 0,
        files: [], architectureSummary: '', interviewTopics: [], sampleQuestions: [],
      });
      projectId = inserted.insertedId.toHexString();
    }

    // Run analysis in background (fire-and-forget)
    this._runAnalysis(userId, owner, repo, projectId, githubToken).catch((err) => {
      console.error('[AST] Background analysis error:', err);
    });

    return projectId;
  }

  private async _runAnalysis(
    userId: string, owner: string, repo: string,
    projectId: string, githubToken?: string,
  ): Promise<void> {
    try {
      const rawFiles = await fetchRepoFiles(owner, repo, githubToken);
      const parsedFiles = rawFiles.map((f) => parseFile(f.path, f.content));

      const languages = [...new Set(parsedFiles.map((f) => f.language).filter((l) => l !== 'other'))];
      const totalFunctions = parsedFiles.reduce((s, f) => s + f.functions.length, 0);

      const { architectureSummary, interviewTopics, sampleQuestions } = await generateAISummary(owner, repo, parsedFiles);

      // Determine description from GitHub
      let description = '';
      try {
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
          headers: githubToken ? { Authorization: `Bearer ${githubToken}` } : {},
        });
        const data = await res.json() as { description?: string };
        description = data.description ?? '';
      } catch { /* non-fatal */ }

      await this.collection.updateOne(
        { _id: new ObjectId(projectId) },
        {
          $set: {
            status: 'done', analyzedAt: new Date(),
            languages, description, totalFunctions,
            totalFiles: parsedFiles.length,
            files: parsedFiles,
            architectureSummary, interviewTopics, sampleQuestions,
          },
        },
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.collection.updateOne(
        { _id: new ObjectId(projectId) },
        { $set: { status: 'error', errorMessage: msg } },
      );
    }
  }

  async deleteProject(userId: string, projectId: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: new ObjectId(projectId), userId });
    return result.deletedCount > 0;
  }

  /** Get a compact context string for the agent — top functions by complexity */
  async getAgentContext(userId: string, projectId: string, query: string): Promise<string> {
    const project = await this.getProject(userId, projectId);
    if (!project || project.status !== 'done') return '';

    const allFunctions = project.files.flatMap((f) =>
      f.functions.map((fn) => ({
        file: f.path, ...fn,
        embeddable: `${f.path}::${fn.name}()\n${fn.signature}\n${fn.docstring ?? ''}`,
      })),
    );

    // Simple keyword match for relevance (no extra vector call needed)
    const queryLower = query.toLowerCase();
    const scored = allFunctions.map((fn) => {
      let score = fn.complexity;
      if (fn.name.toLowerCase().includes(queryLower)) score += 10;
      if (fn.embeddable.toLowerCase().includes(queryLower)) score += 5;
      if (fn.isExported) score += 2;
      return { ...fn, score };
    });

    const top = scored.sort((a, b) => b.score - a.score).slice(0, 6);

    const contextLines = [
      `Project: ${project.owner}/${project.repo}`,
      `Architecture: ${project.architectureSummary}`,
      `Interview topics: ${project.interviewTopics.join(', ')}`,
      '',
      'Relevant functions:',
      ...top.map((fn) => `- ${fn.file} → ${fn.name}(): complexity=${fn.complexity}${fn.docstring ? `, doc: ${fn.docstring}` : ''}`),
      '',
      'Sample questions for this project:',
      ...project.sampleQuestions.slice(0, 3).map((q) => `- [${q.difficulty}] ${q.question}`),
    ];

    return contextLines.join('\n');
  }
}

export const astService = new ASTService();

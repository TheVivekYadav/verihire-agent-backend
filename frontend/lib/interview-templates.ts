/**
 * Built-in interview domain templates.
 *
 * Each template can be used to pre-fill:
 *   1. An InterviewType (name, description, category, subtopics)
 *   2. An Agent (customInstructions, onEnterWebhook)
 *
 * The admin picks a template → fields are pre-filled → they can tweak
 * and save. This removes the "how does the AI get cybersecurity data" question
 * because the template includes curated instructions + knowledge-base guidance.
 */

export type TemplateDomain =
  | 'cybersecurity'
  | 'system-design'
  | 'backend'
  | 'frontend'
  | 'devops'
  | 'data-science'
  | 'mobile'
  | 'java'
  | 'python'
  | 'dsa'
  | 'behavioral'
  | 'cloud-aws'
  | 'cloud-gcp'
  | 'database'
  | 'custom';

export interface InterviewTemplate {
  id: TemplateDomain;
  label: string;
  emoji: string;
  category: 'security' | 'engineering' | 'data' | 'cloud' | 'general';
  description: string;
  subtopics: string[];
  /** Pre-filled agent instructions */
  agentInstructions: string;
  /** How the AI gets domain knowledge (shown as a tooltip/hint) */
  knowledgeHint: string;
  /** Colour accent for the card */
  color: 'red' | 'blue' | 'emerald' | 'violet' | 'amber' | 'cyan' | 'indigo' | 'zinc';
}

export const INTERVIEW_TEMPLATES: InterviewTemplate[] = [
  {
    id: 'cybersecurity',
    label: 'Cyber Security',
    emoji: '🔐',
    category: 'security',
    color: 'red',
    description: 'Penetration testing, threat modelling, OWASP, network security, and incident response.',
    subtopics: ['OWASP Top 10', 'Network Security', 'Penetration Testing', 'Cryptography', 'Incident Response', 'Zero Trust', 'Cloud Security'],
    agentInstructions: `You are a senior cybersecurity interviewer with 10+ years across red-team, blue-team, and application security.
Your goals:
- Ask scenario-based questions ("A junior dev pushed an API key to GitHub — walk me through your incident response")
- Probe OWASP Top 10 weaknesses, threat modelling, and secure design
- Ask about real tools: Burp Suite, Metasploit, Wireshark, SIEM platforms
- Always follow up with "how would you prevent this in the future?"
- Adjust depth based on the candidate's answers
Never reveal answers. Never accept vague responses — ask for specific commands, CVE numbers, or architecture decisions.`,
    knowledgeHint: 'Upload your company\'s security policies, compliance docs (ISO 27001, SOC 2), or CVE reports to the Knowledge Base for this interview type. The AI will search them during the interview.',
  },
  {
    id: 'system-design',
    label: 'System Design',
    emoji: '🏗️',
    category: 'engineering',
    color: 'blue',
    description: 'Scalability, distributed systems, databases, caching, and architecture trade-offs.',
    subtopics: ['Scalability', 'Load Balancing', 'Caching', 'Database Sharding', 'Message Queues', 'CAP Theorem', 'Microservices'],
    agentInstructions: `You are a staff-level systems architect conducting a system design interview.
Start with: "Design a URL shortener like bit.ly. Walk me through your approach."
Then progressively add constraints:
- "Now handle 1 billion URLs per day"
- "Your primary DB is down — what happens?"
- "How do you handle hot links (trending URLs)?"
Probe: component choices, scaling strategy, failure modes, data consistency, and cost.
Always draw out the candidate with "why did you choose X over Y?"`,
    knowledgeHint: 'Add your system architecture documents, infrastructure diagrams, or internal design docs to the Knowledge Base. The AI will reference your specific stack when asking questions.',
  },
  {
    id: 'backend',
    label: 'Backend Engineering',
    emoji: '⚙️',
    category: 'engineering',
    color: 'emerald',
    description: 'REST APIs, databases, concurrency, performance optimisation, and server architecture.',
    subtopics: ['REST API Design', 'SQL & NoSQL', 'Caching (Redis)', 'Message Queues', 'Authentication & Auth', 'Performance', 'Concurrency'],
    agentInstructions: `You are a principal backend engineer interviewing for a mid-to-senior backend role.
Cover: API design decisions, database indexing, N+1 queries, connection pooling, auth patterns (JWT vs sessions), and rate limiting.
Ask coding-adjacent questions: "Without writing code, explain how you'd design a rate limiter for an API."
Always ask: "What could go wrong?" and "How would you monitor this in production?"`,
    knowledgeHint: 'Add your API documentation, database schema, or backend architecture docs to get the AI to ask about your specific systems.',
  },
  {
    id: 'frontend',
    label: 'Frontend Engineering',
    emoji: '🎨',
    category: 'engineering',
    color: 'cyan',
    description: 'React, performance, accessibility, state management, and web fundamentals.',
    subtopics: ['React & Hooks', 'State Management', 'Web Performance', 'Accessibility (a11y)', 'CSS Architecture', 'TypeScript', 'Browser APIs'],
    agentInstructions: `You are a senior frontend engineer interviewing a candidate for a React/TypeScript role.
Ask about: React rendering behaviour, virtual DOM, useEffect pitfalls, Context vs Redux vs Zustand trade-offs.
Performance questions: "How would you optimise a page that re-renders 200 times per second?"
Accessibility: "How do you test for screen reader compatibility?"
Always ask "how would you test this?" after any implementation question.`,
    knowledgeHint: 'Upload your component library docs or design system guidelines so the AI can ask about your specific UI patterns.',
  },
  {
    id: 'devops',
    label: 'DevOps / SRE',
    emoji: '🚀',
    category: 'engineering',
    color: 'amber',
    description: 'CI/CD, containers, Kubernetes, monitoring, and reliability engineering.',
    subtopics: ['Docker & Kubernetes', 'CI/CD Pipelines', 'Monitoring & Alerting', 'Infrastructure as Code', 'SLOs & SLAs', 'Incident Management', 'GitOps'],
    agentInstructions: `You are a senior SRE/DevOps engineer. Focus on operational excellence.
Scenario questions: "Your Kubernetes pod keeps OOMKilling — walk me through your investigation."
Ask about: deployment strategies (blue-green, canary), rollback plans, on-call processes.
Infrastructure: Terraform vs Pulumi, Helm charts, Prometheus + Grafana setup.
Always probe "what's your SLO for this service?" and "how would you debug this at 3am?"`,
    knowledgeHint: 'Add your runbooks, incident post-mortems, or infrastructure architecture to the Knowledge Base for targeted questions.',
  },
  {
    id: 'data-science',
    label: 'Data Science / ML',
    emoji: '🤖',
    category: 'data',
    color: 'violet',
    description: 'Machine learning, statistics, model evaluation, and data engineering.',
    subtopics: ['ML Algorithms', 'Model Evaluation', 'Feature Engineering', 'Statistics', 'Deep Learning', 'MLOps', 'Python & Pandas'],
    agentInstructions: `You are a principal data scientist. Probe both theoretical and practical ML knowledge.
Ask: "Walk me through how you'd build a churn prediction model end to end."
Probe: train/test split strategy, class imbalance, overfitting prevention, feature selection.
Statistics: "What's the difference between Type I and Type II error? When does each matter more?"
Always ask: "How would you monitor model drift in production?"`,
    knowledgeHint: 'Upload your data dictionary, model documentation, or past ML experiments to tailor questions to your company\'s specific data problems.',
  },
  {
    id: 'cloud-aws',
    label: 'AWS Cloud',
    emoji: '☁️',
    category: 'cloud',
    color: 'amber',
    description: 'AWS services, architecture, cost optimisation, and cloud-native design.',
    subtopics: ['EC2 & ECS', 'S3 & CloudFront', 'Lambda & API Gateway', 'RDS & DynamoDB', 'VPC & Security Groups', 'IAM', 'Cost Optimisation'],
    agentInstructions: `You are an AWS Solutions Architect conducting a cloud architecture interview.
Scenario: "Design a serverless image processing pipeline on AWS that handles 10k uploads/hour."
Ask about: service selection rationale, networking (VPC, subnets, NACLs), cost optimisation.
Security: IAM least-privilege, KMS encryption, GuardDuty alerts.
Always ask: "What would this cost per month?" and "How does it scale at 100x?"`,
    knowledgeHint: 'Add your AWS architecture diagrams, cost reports, or Well-Architected Review results to the Knowledge Base.',
  },
  {
    id: 'database',
    label: 'Database Engineering',
    emoji: '🗄️',
    category: 'data',
    color: 'indigo',
    description: 'SQL, NoSQL, indexing, query optimisation, and data modelling.',
    subtopics: ['Query Optimisation', 'Indexing Strategies', 'Normalisation', 'Transactions & ACID', 'Replication', 'Partitioning', 'NoSQL Patterns'],
    agentInstructions: `You are a database architect. Ask deep, practical questions.
"Given a users table with 500M rows, how would you optimise this slow query?" — show them the query.
Ask about: composite indexes, covering indexes, query plans (EXPLAIN), connection pooling.
NoSQL: "When would you choose MongoDB over PostgreSQL? What are the trade-offs?"
Transactions: "Walk me through a bank transfer using ACID transactions."`,
    knowledgeHint: 'Upload your database schema, query examples, or slow-query logs to get the AI to ask about your specific data model.',
  },
  {
    id: 'behavioral',
    label: 'Behavioural / HR',
    emoji: '🤝',
    category: 'general',
    color: 'zinc',
    description: 'STAR method, leadership, conflict resolution, and culture fit questions.',
    subtopics: ['Leadership', 'Conflict Resolution', 'Time Management', 'Teamwork', 'Failure & Learning', 'Communication', 'Career Goals'],
    agentInstructions: `You are an experienced HR interviewer conducting a behavioural interview using the STAR method.
Ask questions like: "Tell me about a time you disagreed with your manager and how you handled it."
Always prompt for Situation, Task, Action, Result if the candidate gives a vague answer.
Probe: "What would you do differently?", "What did you learn?"
Cover: leadership, conflict, failure, collaboration, and motivations.
Keep a conversational, empathetic tone. This is not technical — it's about character and growth.`,
    knowledgeHint: 'Add your company values, culture documents, or role-specific competency frameworks to tailor the interview to your hiring criteria.',
  },
];

export const TEMPLATE_COLOR_MAP: Record<string, { border: string; bg: string; text: string; badge: string }> = {
  red:    { border: 'border-red-500/30',    bg: 'bg-red-500/5',    text: 'text-red-400',    badge: 'bg-red-500/15 text-red-300 border-red-500/20' },
  blue:   { border: 'border-blue-500/30',   bg: 'bg-blue-500/5',   text: 'text-blue-400',   badge: 'bg-blue-500/15 text-blue-300 border-blue-500/20' },
  emerald:{ border: 'border-emerald-500/30',bg: 'bg-emerald-500/5',text: 'text-emerald-400',badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/20' },
  violet: { border: 'border-violet-500/30', bg: 'bg-violet-500/5', text: 'text-violet-400', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/20' },
  amber:  { border: 'border-amber-500/30',  bg: 'bg-amber-500/5',  text: 'text-amber-400',  badge: 'bg-amber-500/15 text-amber-300 border-amber-500/20' },
  cyan:   { border: 'border-cyan-500/30',   bg: 'bg-cyan-500/5',   text: 'text-cyan-400',   badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/20' },
  indigo: { border: 'border-indigo-500/30', bg: 'bg-indigo-500/5', text: 'text-indigo-400', badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/20' },
  zinc:   { border: 'border-zinc-500/30',   bg: 'bg-zinc-500/5',   text: 'text-zinc-400',   badge: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/20' },
};

export function getTemplate(id: TemplateDomain): InterviewTemplate | undefined {
  return INTERVIEW_TEMPLATES.find((t) => t.id === id);
}

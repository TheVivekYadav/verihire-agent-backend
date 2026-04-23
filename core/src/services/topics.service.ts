export interface TopicDefinition {
    id: string;
    name: string;
    category: 'core' | 'dev';
    description: string;
    subtopics: string[];
}

const TOPICS: TopicDefinition[] = [
    // ────────────────────────────────────────────
    // Core B.Tech CS subjects
    // ────────────────────────────────────────────
    {
        id: 'os',
        name: 'Operating Systems',
        category: 'core',
        description: 'Processes, threads, memory management, scheduling, file systems, deadlocks',
        subtopics: [
            'Process Management', 'Threads & Concurrency', 'CPU Scheduling',
            'Memory Management', 'Virtual Memory', 'File Systems',
            'Deadlocks', 'Synchronisation (Mutex, Semaphores)', 'I/O Management',
        ],
    },
    {
        id: 'dsa',
        name: 'Data Structures & Algorithms',
        category: 'core',
        description: 'Arrays, linked lists, trees, graphs, sorting, searching, dynamic programming',
        subtopics: [
            'Arrays & Strings', 'Linked Lists', 'Stacks & Queues',
            'Trees & BST', 'Heaps', 'Graphs (BFS/DFS)',
            'Sorting & Searching', 'Dynamic Programming', 'Greedy Algorithms',
            'Hashing', 'Recursion & Backtracking',
        ],
    },
    {
        id: 'dbms',
        name: 'Database Management Systems',
        category: 'core',
        description: 'SQL, normalization, transactions, indexing, NoSQL concepts',
        subtopics: [
            'Relational Model & SQL', 'Normalisation (1NF–BCNF)', 'ER Diagrams',
            'Transactions & ACID', 'Concurrency Control', 'Indexing & B-Trees',
            'Joins & Query Optimisation', 'NoSQL Overview', 'Stored Procedures & Triggers',
        ],
    },
    {
        id: 'cn',
        name: 'Computer Networks',
        category: 'core',
        description: 'OSI/TCP-IP models, protocols, routing, security',
        subtopics: [
            'OSI & TCP/IP Model', 'IP Addressing & Subnetting', 'TCP vs UDP',
            'HTTP/HTTPS', 'DNS & DHCP', 'Routing Algorithms',
            'Network Security', 'Sockets', 'Congestion Control',
        ],
    },
    {
        id: 'oops',
        name: 'Object-Oriented Programming',
        category: 'core',
        description: 'Classes, inheritance, polymorphism, abstraction, encapsulation, design patterns',
        subtopics: [
            'Classes & Objects', 'Inheritance', 'Polymorphism',
            'Abstraction & Encapsulation', 'Interfaces & Abstract Classes',
            'SOLID Principles', 'Design Patterns (Creational/Structural/Behavioural)',
            'Exception Handling', 'Generics & Templates',
        ],
    },
    {
        id: 'se',
        name: 'Software Engineering',
        category: 'core',
        description: 'SDLC, agile, testing, version control, CI/CD fundamentals',
        subtopics: [
            'SDLC Models (Waterfall, Agile, Scrum)', 'Requirements Engineering',
            'Software Testing (Unit, Integration, E2E)', 'Version Control (Git)',
            'CI/CD Basics', 'Code Reviews', 'Technical Debt',
            'Documentation', 'Estimation Techniques',
        ],
    },
    {
        id: 'dl',
        name: 'Digital Logic & Computer Organisation',
        category: 'core',
        description: 'Logic gates, combinational circuits, sequential circuits, CPU architecture — with interactive circuit simulation',
        subtopics: [
            'Number Systems & Boolean Algebra',
            'Logic Gates (AND, OR, NOT, NAND, NOR, XOR, XNOR)',
            'Boolean Simplification & Karnaugh Maps',
            'Combinational Circuits (Adders, Subtractors, MUX, Decoders)',
            'Sequential Circuits (Flip-Flops, Registers, Counters)',
            'Finite State Machines',
            'CPU Architecture & Datapath',
            'Instruction Set Architecture',
            'Pipelining & Hazards',
            'Memory Hierarchy & Cache',
            'Circuit Simulation & Truth Tables',
        ],
    },
    {
        id: 'compiler',
        name: 'Compiler Design',
        category: 'core',
        description: 'Lexical analysis, parsing, intermediate code, optimisation',
        subtopics: [
            'Lexical Analysis', 'Parsing (Top-Down, Bottom-Up)', 'Syntax-Directed Translation',
            'Intermediate Code Generation', 'Code Optimisation', 'Code Generation',
            'Regular Expressions & Finite Automata', 'Context-Free Grammars',
        ],
    },
    // ────────────────────────────────────────────
    // Developer technology tracks
    // ────────────────────────────────────────────
    {
        id: 'javascript',
        name: 'JavaScript',
        category: 'dev',
        description: 'ES6+, async/await, prototypes, DOM, event loop',
        subtopics: [
            'ES6+ Features', 'Closures & Scope', 'Prototypal Inheritance',
            'Async/Await & Promises', 'Event Loop', 'DOM Manipulation',
            'Modules (CJS/ESM)', 'Error Handling', 'TypeScript Basics',
        ],
    },
    {
        id: 'mern',
        name: 'MERN Stack',
        category: 'dev',
        description: 'MongoDB, Express.js, React, Node.js full-stack development',
        subtopics: [
            'Node.js & Event-Driven Architecture', 'Express.js REST APIs',
            'MongoDB & Mongoose', 'React Hooks & State Management',
            'Authentication (JWT/OAuth)', 'RESTful API Design',
            'React Router', 'Deployment & Environment Variables',
        ],
    },
    {
        id: 'devops',
        name: 'DevOps',
        category: 'dev',
        description: 'Docker, Kubernetes, CI/CD pipelines, cloud, monitoring',
        subtopics: [
            'Docker & Containerisation', 'Kubernetes Basics', 'CI/CD Pipelines',
            'Infrastructure as Code (Terraform)', 'Cloud Providers (AWS/GCP/Azure)',
            'Monitoring & Logging (Prometheus, Grafana)', 'Networking in Containers',
            'GitOps', 'Site Reliability Engineering',
        ],
    },
    {
        id: 'java',
        name: 'Java',
        category: 'dev',
        description: 'Core Java, Spring Boot, JVM, multithreading, collections',
        subtopics: [
            'Java Fundamentals & OOP', 'Collections Framework', 'Generics',
            'Multithreading & Concurrency', 'JVM & Memory Management',
            'Spring Boot', 'JPA & Hibernate', 'Unit Testing (JUnit)',
            'Streams & Lambda Expressions',
        ],
    },
    {
        id: 'python',
        name: 'Python',
        category: 'dev',
        description: 'Core Python, web frameworks, data handling, async',
        subtopics: [
            'Python Fundamentals', 'OOP in Python', 'Decorators & Generators',
            'Async IO', 'FastAPI / Django / Flask', 'Data Handling (pandas, numpy)',
            'Testing (pytest)', 'Packaging & Virtual Environments',
        ],
    },
    {
        id: 'system_design',
        name: 'System Design',
        category: 'dev',
        description: 'Scalability, microservices, caching, load balancing, databases at scale',
        subtopics: [
            'Scalability Fundamentals', 'Load Balancing', 'Caching (Redis, CDN)',
            'Microservices vs Monolith', 'Message Queues (Kafka, RabbitMQ)',
            'Database Sharding & Replication', 'API Design & Rate Limiting',
            'CAP Theorem', 'Distributed Systems Concepts',
        ],
    },
    {
        id: 'react',
        name: 'React',
        category: 'dev',
        description: 'Hooks, component design, state management, performance',
        subtopics: [
            'JSX & Component Lifecycle', 'Hooks (useState, useEffect, useContext)',
            'State Management (Redux, Zustand)', 'React Router',
            'Performance Optimisation (memo, useMemo, useCallback)',
            'Testing with React Testing Library', 'Server Components (Next.js)',
        ],
    },
    {
        id: 'cloud',
        name: 'Cloud Computing',
        category: 'dev',
        description: 'AWS/GCP/Azure services, serverless, storage, IAM',
        subtopics: [
            'Cloud Service Models (IaaS/PaaS/SaaS)', 'Compute (EC2, Cloud Run)',
            'Storage (S3, GCS)', 'Serverless (Lambda, Cloud Functions)',
            'IAM & Security', 'Networking (VPC, Subnets)', 'Managed Databases',
            'Cost Optimisation', 'Multi-Region Architectures',
        ],
    },
];

export class TopicsService {
    getAllTopics(): TopicDefinition[] {
        return TOPICS;
    }

    getTopicsByCategory(category: 'core' | 'dev'): TopicDefinition[] {
        return TOPICS.filter((t) => t.category === category);
    }

    getTopicById(id: string): TopicDefinition | undefined {
        return TOPICS.find((t) => t.id === id);
    }

    getCategoryList(): { id: string; label: string; count: number }[] {
        const categories = ['core', 'dev'] as const;
        return categories.map((c) => ({
            id: c,
            label: c === 'core' ? 'Core B.Tech Subjects' : 'Developer Technologies',
            count: TOPICS.filter((t) => t.category === c).length,
        }));
    }
}

export const topicsService = new TopicsService();

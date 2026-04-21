# VeriHire: An AI-Powered Real-Time Technical Interview Platform

## Full Major Project Report Draft

**Submitted By:** [Student Name(s)]  
**Roll Number(s):** [Roll Number(s)]  
**Under the Guidance of:** [Guide Name], [Designation]  
**Department:** Computer Science / Information Technology  
**College:** [College Name]  
**University:** [University Name]  
**Academic Session:** [Year]

This document is designed to be **copy-paste ready** for a college major-project submission. It is written in formal academic English, aligned to the current VeriHire repository, and intentionally includes placeholders for institutional details, figures, screenshots, and final formatting choices that are usually completed in Microsoft Word or Google Docs before submission.

---

## Title Page

**VeriHire: An AI-Powered Real-Time Technical Interview Platform**  

A Major Project Report submitted in partial fulfillment of the requirements for the award of the degree of **Bachelor of Technology / Bachelor of Engineering in Computer Science / Information Technology**

Submitted by  
**[Student Name 1] - [Roll Number 1]**  
**[Student Name 2] - [Roll Number 2]**  
**[Student Name 3] - [Roll Number 3]**  
**[Student Name 4] - [Roll Number 4]**  

Under the guidance of  
**[Guide Name]**  
**[Designation, Department]**  

Department of Computer Science / Information Technology  
**[College Name]**  
**[University Name]**  
**[Year]**

---

## Bonafide Certificate

This is to certify that the project report entitled **"VeriHire: An AI-Powered Real-Time Technical Interview Platform"** submitted by **[Student Name(s)]**, bearing roll numbers **[Roll Number(s)]**, to the **Department of Computer Science / Information Technology**, **[College Name]**, is a bonafide record of the work carried out by them under my supervision and guidance during the academic year **[Year]**.

This work is being submitted in partial fulfillment of the requirements for the award of the degree of **Bachelor of Technology / Bachelor of Engineering in Computer Science / Information Technology**.

**Project Guide**  
[Guide Name]  
[Designation]

**Head of Department**  
[HOD Name]  
[Designation]

**Date:** [Date]  
**Place:** [Place]

---

## Declaration

We hereby declare that the project work entitled **"VeriHire: An AI-Powered Real-Time Technical Interview Platform"** is an original piece of work carried out by us under the supervision of **[Guide Name]**. This report has not been submitted in full or in part to any other university or institution for the award of any degree, diploma, or certificate.

Wherever references have been used, they have been properly acknowledged and cited. We take full responsibility for the contents of this report and for the authenticity of the work presented in it.

**Student Signatures:**  
[Student Name 1]  
[Student Name 2]  
[Student Name 3]  
[Student Name 4]

---

## Acknowledgement

We express our sincere gratitude to **[Guide Name]**, our project guide, for valuable guidance, constant encouragement, and constructive feedback throughout the planning, design, implementation, and documentation phases of this project. Their support helped us shape the idea into a technically sound and academically meaningful system.

We would also like to thank the **Head of Department**, faculty members, and the staff of the Department of Computer Science / Information Technology at **[College Name]** for providing the academic environment and institutional support required to complete this work. Their suggestions and timely inputs were helpful at many stages of development.

Our gratitude also extends to the developers and communities behind the open-source and developer platforms that made this project possible, especially **Next.js**, **React**, **Express**, **TypeScript**, **LiveKit**, **OpenAI**, **Deepgram**, **Neo4j**, **MongoDB**, **Qdrant**, **Clerk**, **Stripe**, **Sentry**, and **Langfuse**.

Finally, we thank our family members, friends, and peers for their motivation, patience, and support throughout the duration of this project.

---

## Abstract

Technical interviews play a central role in modern software hiring, but the conventional process continues to suffer from important limitations. Human-led interviews are difficult to scale, expensive to coordinate, and often inconsistent in depth and evaluation criteria. Different interviewers may focus on different problem areas, ask questions of varying difficulty, or provide unstructured feedback that is difficult to compare across candidates. These issues reduce both fairness and operational efficiency.

This report presents **VeriHire**, an AI-powered real-time technical interview platform designed to address these limitations through a voice-first conversational interviewing workflow. VeriHire allows candidates to participate in live, voice-driven technical interviews conducted by an AI agent. The system combines browser-based interaction, real-time media orchestration, speech recognition, large language model reasoning, and text-to-speech synthesis to simulate a structured yet adaptive interview environment. The output of each session is stored as a structured scorecard containing summary insights, question-level feedback, and interview history.

The platform is architected as a multi-service system. The **frontend** is built with **Next.js 15**, **React 19**, and **Clerk** for authentication and user experience. The **core backend** is built with **Node.js**, **Express 5**, and **TypeScript**, and is responsible for API orchestration, business rules, profile management, billing, interview storage, and admin functionality. The **voice agent** is implemented in **Python** using the **LiveKit Agents SDK**, **OpenAI**, **Deepgram**, and a memory layer for context continuity. **Neo4j** is used as the graph store for user profile and interview relationship modeling, **MongoDB** stores flexible interview and admin documents, and **Qdrant** supports semantic retrieval for interview summaries and memory-backed context.

In addition to the interview workflow, VeriHire includes support for resume parsing, GitHub-based profile enrichment, knowledge-base retrieval, configurable interview agents, and a billing pathway using Stripe. The system is containerized with Docker Compose, making it suitable for local development, guided demonstrations, and self-hosted deployments.

The contribution of this project lies in demonstrating how conversational AI, graph-based data modeling, real-time communication, and configurable backend-driven agent behavior can be integrated into a coherent platform for technical interviews. VeriHire is not merely a chatbot-based screening tool; it is an extensible interview system that preserves structured outcomes and cross-session context while remaining aligned with practical software engineering architecture.

**Keywords:** AI interview platform, real-time voice agent, LiveKit, technical interview automation, graph database, semantic search, candidate memory, full-stack web application.

---

## Table of Contents

Use the word processor's automatic Table of Contents generation after pasting this document. The chapter and heading hierarchy in this markdown is intentionally structured to make that step straightforward.

---

## List of Figures

The final report should include the following figures. Placeholder positions are already provided in later chapters.

1. Figure 3.1 - Candidate Use Case Diagram  
2. Figure 3.2 - Admin Use Case Diagram  
3. Figure 3.3 - Data Flow Diagram Level 0  
4. Figure 3.4 - Data Flow Diagram Level 1  
5. Figure 3.5 - Logical Data Model / ER and Graph View  
6. Figure 4.1 - High-Level System Architecture  
7. Figure 4.2 - Core Backend Module Structure  
8. Figure 4.3 - Voice Agent Runtime Pipeline  
9. Figure 4.4 - Frontend Application Structure  
10. Figure 4.5 - Deployment Topology with Docker Compose  
11. Figure 4.6 - User Registration and Profile Setup Sequence  
12. Figure 4.7 - Resume Parsing Sequence  
13. Figure 4.8 - Voice Interview Execution Sequence  
14. Figure 4.9 - Admin Agent Configuration Sequence  
15. Figure 6.1 onward - Application Screenshots

## List of Tables

1. Table 3.1 - Functional Requirements  
2. Table 3.2 - Non-Functional Requirements  
3. Table 4.1 - Core Backend Service Responsibilities  
4. Table 5.1 - Development Environment Summary  
5. Table 7.1 - Technical Challenges and Solutions  
6. Table 7.2 - Comparison with Existing Solutions  
7. Table A.1 - Environment Variable Summary  
8. Table 8.1 - Estimated Report Length

## List of Abbreviations

| Abbreviation | Expansion |
|---|---|
| AI | Artificial Intelligence |
| API | Application Programming Interface |
| JWT | JSON Web Token |
| LLM | Large Language Model |
| NLP | Natural Language Processing |
| OTLP | OpenTelemetry Protocol |
| RAG | Retrieval-Augmented Generation |
| REST | Representational State Transfer |
| STT | Speech-to-Text |
| TTS | Text-to-Speech |
| VAD | Voice Activity Detection |
| VoIP | Voice over Internet Protocol |
| WebRTC | Web Real-Time Communication |
| UI | User Interface |
| UX | User Experience |
| CRUD | Create, Read, Update, Delete |
| DB | Database |
| SDK | Software Development Kit |
| SFU | Selective Forwarding Unit |

---

# Chapter 1 - Introduction

## 1.1 Background and Motivation

Technical interviews are among the most influential steps in the hiring pipeline for software engineers and other technology roles. Unlike multiple-choice tests or resume reviews, interviews attempt to evaluate how a candidate thinks, explains ideas, reasons about trade-offs, and communicates technical concepts in real time. However, the quality and consistency of traditional interview processes vary greatly from one organization to another and even from one interviewer to another within the same organization.

In many hiring setups, interviewers rely on personal judgment, informal notes, and ad hoc questioning patterns. While experienced interviewers can conduct insightful interviews, this process is difficult to scale and often produces uneven outcomes. One interviewer may focus on theoretical computer science, another on project experience, and another on communication or behavioral signals. This lack of standardization introduces variability that affects fairness, comparability, and candidate confidence.

The operational cost of interviewing is also significant. Technical staff must dedicate time to conducting interviews, reviewing profiles, coordinating schedules, and documenting outcomes. For startups and growing teams, repeated early-stage interviews consume engineering bandwidth that could otherwise be spent on product work. For larger organizations, the challenge is not only conducting interviews but also maintaining a consistent evaluation framework across multiple interviewers and departments.

At the same time, recent advances in AI and real-time communication have created a new opportunity. Large language models can now generate context-aware questions, maintain multi-turn conversations, summarize answers, and produce structured evaluations. Speech-to-text and text-to-speech technologies have matured enough to enable natural voice interactions in near real time. Platforms such as LiveKit make it possible to orchestrate low-latency audio rooms in the browser, while modern full-stack frameworks simplify building connected user-facing systems.

These developments motivated the creation of VeriHire. The core idea behind VeriHire is that a voice-driven AI interview system can reduce manual effort, improve consistency, and preserve structured candidate records while still feeling interactive and adaptive. Rather than replacing every aspect of human judgment, the platform aims to automate repeatable technical interview workflows and produce auditable artifacts that can support later review and decision-making.

## 1.2 Problem Statement

The problem addressed by this project arises from a combination of technical, operational, and evaluative limitations in conventional interviewing systems.

First, interview evaluation is often inconsistent. Different interviewers frame questions differently, apply different rubrics, and place different emphasis on confidence, communication, coding depth, or domain familiarity. As a result, two candidates with similar ability may receive very different interview experiences and outcomes.

Second, live interviews are expensive to conduct. They require the involvement of technically capable staff, careful calendar coordination, repeated preparation, and post-interview documentation. This slows recruitment, introduces scheduling friction, and increases the cost of screening at scale.

Third, feedback from many interview processes is weakly structured. Notes may be written in free form, scorecards may be incomplete, and prior sessions may not be easy to retrieve or compare. When candidates return for future roles or repeated interview rounds, organizations often fail to make use of historical context in a systematic way.

Fourth, many existing automated interview products either remain heavily scripted, focus on asynchronous video answers, or are delivered as proprietary software-as-a-service offerings that offer limited customization and limited transparency. There remains a practical need for an interview platform that is voice-driven, configurable, extensible, and self-hostable.

Therefore, the problem can be stated as follows:  
**To design and implement a real-time AI-powered technical interview platform that can conduct voice-based interviews, maintain structured candidate records, support configurable interview behavior, and provide a scalable alternative to manually conducted early-stage technical interviews.**

## 1.3 Objectives of the Project

The key objectives of VeriHire are:

1. To design and implement a complete AI-powered interview platform with separate frontend, backend, and voice agent layers.
2. To support real-time voice-based interviews using a speech-to-text, language model, and text-to-speech pipeline.
3. To store candidate profile information, interview outcomes, and related metadata in a structured and queryable manner.
4. To enable AI-generated summaries and question-level evaluation artifacts for each interview.
5. To support continuity across sessions through memory retrieval and historical context.
6. To provide administrators with a configurable dashboard for interview types, agent behavior, and knowledge-base content.
7. To package the system in a Docker-friendly form suitable for demonstration and deployment.

These objectives reflect both product goals and software engineering goals. The project is intended not only to automate an interview conversation, but also to demonstrate proper multi-service architecture, data modeling, and practical AI integration.

## 1.4 Scope of the Project

The scope of VeriHire includes candidate onboarding, profile management, resume intelligence, GitHub-based enrichment, interview orchestration, structured result persistence, and administrative configuration. Candidates can authenticate, manage their profile, upload documents, and participate in voice-driven interviews through a browser interface. Interview outputs are stored and can later be reviewed through history and detail views.

On the administrative side, the platform supports management of voice agent configurations, interview types, knowledge-base content, user-facing operational data, and system-level visibility. The current repository also includes billing-related components, allowing interview usage to be tied to a credit-based model where required.

The project focuses on **audio-first technical interviewing**. It does not currently attempt full-scale video proctoring, biometric analysis, final hiring decision automation, or enterprise-grade recruitment analytics. These areas are considered outside the current implementation scope and belong more naturally to future work.

## 1.5 Expected Outcomes

The expected outcome of the project is a working proof-of-concept platform that demonstrates the viability of AI-assisted technical interviewing in a real software system. Specifically, the project aims to produce:

- a candidate-facing platform for authenticated voice interviews,
- a backend capable of storing structured interview artifacts,
- a configurable AI voice agent that can ask questions and invoke backend tools,
- persistent profile and interview history storage,
- a semantic retrieval pathway for memory and contextual enrichment, and
- a deployable multi-service setup using Docker Compose.

From an academic perspective, the project is expected to demonstrate skills in distributed system design, full-stack development, database modeling, API design, AI integration, and documentation.

## 1.6 Organization of the Report

This report is organized into eight chapters. Chapter 1 introduces the problem domain, motivation, objectives, and scope. Chapter 2 reviews related literature on automated interviews, conversational AI, graph databases, vector search, persistent memory systems, and real-time communication infrastructure. Chapter 3 presents the feasibility analysis, system requirements, use cases, data flows, and logical schema.

Chapter 4 explains the architecture and system design, including the backend, frontend, voice agent, deployment topology, and interaction sequences. Chapter 5 covers implementation details across the major modules and services. Chapter 6 presents the expected screenshots, measurable outcomes, and test result artifacts. Chapter 7 discusses how the project objectives were achieved, the challenges faced during development, and the limitations of the current approach. Chapter 8 concludes the report and outlines future enhancement directions.

---

# Chapter 2 - Literature Review and Related Work

## 2.1 Evolution of Automated Interview Systems

Automated interviewing has historically evolved through several stages. The earliest forms of interview automation were simple rule-based questionnaires or chatbot flows in which pre-defined questions were asked in a fixed sequence. These systems were useful for basic screening because they reduced recruiter effort and allowed structured data collection, but they offered limited adaptability and often felt unnatural to candidates.

The next stage involved asynchronous assessment platforms, especially those built around video submissions and automated scoring. Candidates were asked to record responses to standardized prompts, after which the platform attempted to evaluate those responses using a combination of metadata, keyword features, timing, and machine learning models. These systems improved scalability but typically reduced the conversational richness of a real interview.

Commercial products such as HireVue and Pymetrics popularized AI-assisted hiring workflows, but these tools often remained closed, expensive, or specialized. They frequently emphasized enterprise integration and behavioral assessment rather than an open, configurable, technical interview workflow. From a product-design perspective, many such systems also lacked strong self-hosting options and did not expose the internal interview logic in a transparent or developer-friendly manner.

The rise of modern LLMs and real-time AI agents creates a distinct new phase in this evolution. Instead of static forms or fixed branching logic, systems can now support dynamic questioning, topic-aware follow-ups, and voice-first interactions. VeriHire is positioned in this phase: it is designed as a live, adaptive, AI-powered interview platform rather than as a static automation script.

## 2.2 Large Language Models in Hiring

Large language models have transformed the way AI systems handle text understanding and generation. Models in the GPT family, along with other instruction-tuned architectures, can follow prompts, maintain dialogue state within a session, summarize large bodies of text, generate questions, and return structured outputs in machine-readable formats. These capabilities make LLMs highly relevant to recruiting and assessment systems.

In the context of hiring, LLMs can be used for resume parsing, role-specific question generation, candidate response analysis, follow-up prompting, and feedback summarization. They can also help standardize the language of scorecards and reduce the burden on interviewers who would otherwise need to document everything manually. However, their use introduces important concerns: hallucination, bias, overconfidence, and lack of consistent scoring behavior if prompts are not carefully controlled.

Because of these concerns, many modern AI hiring systems do not treat the model as an autonomous decision-maker. Instead, the LLM is used as an assistive layer that produces structured evidence, summaries, or suggestions that remain reviewable. This is the approach followed in VeriHire. The LLM is used to drive real-time conversation and generate structured result artifacts, but the platform is designed to preserve those outputs in an auditable and queryable form.

## 2.3 Real-Time Voice AI Pipelines

A real-time voice AI system typically consists of four tightly coupled components: voice activity detection, speech-to-text, language reasoning, and text-to-speech. The candidate speaks through the browser or client application, the system detects utterance boundaries, the audio is transcribed, the LLM reasons over the transcript and context, and the response is synthesized as spoken audio.

The challenge is not simply correctness but **latency**. If the system takes too long between turns, the conversational experience feels artificial. End-to-end latency is affected by speech recognition speed, prompt design, network conditions, TTS synthesis time, and room orchestration. Production voice agents therefore require careful engineering around model selection, buffering, and initialization behavior.

Deepgram, Whisper, and Google Speech are widely used for recognition. OpenAI TTS, ElevenLabs, and Azure Neural Voice are common synthesis options. Voice activity detection models such as Silero help the system understand when to start and stop processing speech. VeriHire adopts this general pipeline approach and integrates it with LiveKit-based room management to support a practical browser-to-agent voice conversation flow.

## 2.4 Graph Databases for Knowledge Representation

Candidate profiles are naturally relationship-oriented. A single user may have multiple skills, experience items, educational records, interviews, and topic-specific historical results. When data has this structure, graph databases offer significant advantages over flat or join-heavy relational modeling.

Neo4j, a popular property graph database, represents data as nodes, relationships, and properties. This model allows expressive multi-hop traversal using Cypher. Queries such as "find the candidate's skills, past interviews, and associated topic summaries" become more natural in a graph than in a traditional normalized schema, especially when relationships need to be explored flexibly.

In VeriHire, the graph approach aligns well with profile enrichment and interview context assembly. By representing a user and related entities as connected nodes, the backend can fetch a coherent view of the candidate's profile and history, which can then be used to improve both UI presentation and AI prompting.

## 2.5 Vector Databases and Semantic Search

Traditional keyword search is often insufficient for conversational AI systems because relevant context does not always share the same wording as the user's current query. Vector databases address this problem by storing embeddings that capture semantic similarity. A query can then be matched against prior summaries, notes, or knowledge-base entries based on meaning rather than exact lexical overlap.

Qdrant is a vector database designed to support efficient similarity search over stored vectors with metadata payloads. In AI systems, Qdrant is often used to back retrieval-augmented generation workflows, memory search, document retrieval, and semantic ranking.

VeriHire uses a vector layer for interview summary search and contextual retrieval. This allows the system to support features such as semantic interview history search and knowledge-base matching without relying solely on raw text matching. Even when the vector layer is unavailable, a compatible in-memory fallback allows development and testing to continue with the same API shape.

## 2.6 Persistent Memory in Conversational Agents

A limitation of standard LLM calls is that the model is generally stateless across separate sessions. Once a session ends, prior context is lost unless it is stored and reintroduced deliberately. This is especially limiting in interview platforms, where repeated interactions with the same candidate should ideally build on earlier observations rather than start from zero each time.

Persistent memory systems provide a solution by storing user-scoped memories or summaries that can be retrieved later based on relevance. A memory may include prior strengths, weak areas, preferred topics, or session outcomes. During a later session, retrieved memories can be incorporated into the system prompt, giving the impression of continuity and improving personalization.

VeriHire incorporates this concept through a memory layer in the Python voice agent. At session start, relevant prior items can be retrieved and appended to the instructions. After the interview, new summary information can be stored. This does not make the LLM permanently stateful, but it creates a practical approximation of cross-session memory.

## 2.7 Real-Time Communication Protocols

WebRTC is the standard technology stack for browser-based real-time media communication. It includes mechanisms such as ICE for connectivity establishment, SDP for session negotiation, and DTLS-SRTP for secure encrypted transport. Building directly on raw WebRTC can be complex, especially when multiple rooms, participants, and media flows must be managed reliably.

LiveKit provides an abstraction layer on top of WebRTC using an SFU-oriented architecture. It simplifies room creation, participant handling, audio transport, and server-side integrations. This makes it well suited for applications in which an AI agent must join a live room as if it were another participant.

The LiveKit Agents SDK further extends this approach by allowing developers to build agent workers that can listen, reason, speak, and publish events into the room lifecycle. VeriHire relies on this architecture to connect the browser UI and the AI interviewer in a real-time conversational environment.

## 2.8 Gaps Identified from Existing Work

The literature and current product ecosystem reveal a practical gap. On one side are static interview forms, rule-based bots, and basic asynchronous screening systems. On the other are advanced enterprise SaaS platforms that may be costly, opaque, and difficult to customize or self-host. There are relatively few platforms that are simultaneously:

- voice-driven,
- based on modern LLM conversation,
- self-hostable or developer-friendly,
- capable of structured score persistence,
- and designed with configurable multi-service architecture.

VeriHire aims to occupy that space. It combines modern AI and real-time communication with a backend that stores structured data and supports configurable interview behavior. This makes it a useful case study for how practical AI systems can be engineered in a transparent and extensible way.

---

# Chapter 3 - System Analysis and Requirements

## 3.1 Feasibility Study

### 3.1.1 Technical Feasibility

The project is technically feasible because all major building blocks required for implementation are available as mature SDKs, APIs, or open-source services. The frontend stack, based on Next.js and React, is well suited for building authenticated browser-based experiences. The backend stack, based on Express and TypeScript, supports rapid API development and integration with multiple storage backends. The Python agent ecosystem around LiveKit enables event-driven voice agents that can operate in real time.

The storage design is also technically achievable. Neo4j supports graph-oriented profile modeling, MongoDB supports flexible session and configuration documents, and Qdrant supports vector storage for similarity search. The availability of ready-made services for authentication, billing, speech, and language modeling reduces the need to build complex infrastructure from scratch.

### 3.1.2 Operational Feasibility

Operational feasibility refers to whether the system can realistically be deployed, run, and maintained in a typical project setting. VeriHire is designed as a containerized multi-service application with clear boundaries between the frontend, backend, and agent services. The repository provides a root `docker-compose.yml` and environment examples that make local startup and guided deployment feasible.

The use of Docker Compose also improves reproducibility across development environments. New contributors can understand the system as a set of cooperating services rather than a monolithic application. This makes the project operationally realistic for academic demonstration, local lab usage, and small-scale hosted deployment.

### 3.1.3 Economic Feasibility

Economically, the platform is feasible because it can follow a pay-per-use or credit-based model. Interview sessions are the main cost-bearing unit because they consume AI inference, speech services, and infrastructure resources. The repository includes billing-related components that support a Stripe-based credit grant flow. This creates a workable path toward controlled usage and cost recovery.

From an academic prototype standpoint, the economic feasibility is further strengthened by the fact that the core architectural services can be self-hosted or run in development-friendly modes. This reduces dependence on expensive proprietary hiring infrastructure and makes the solution suitable for demonstration without large upfront costs.

## 3.2 Functional Requirements

Table 3.1 summarizes the core functional requirements of the system.

**Table 3.1 - Functional Requirements**

| ID | Requirement Description |
|---|---|
| FR-01 | The system shall authenticate candidates using Clerk-based email or OAuth login. |
| FR-02 | The system shall support resume upload in PDF or DOCX form and extract structured profile information. |
| FR-03 | The system shall support GitHub-based profile enrichment to infer additional candidate skills or languages. |
| FR-04 | The system shall provide a voice interview session where candidate speech is transcribed, processed by an AI agent, and answered via generated speech. |
| FR-05 | The system shall allow the voice agent to invoke backend tools such as profile updates, knowledge search, progress save, and interview completion. |
| FR-06 | The system shall store interview results with score, summary, and detailed question-level feedback. |
| FR-07 | The system shall provide interview history retrieval and semantic search over prior interviews. |
| FR-08 | The system shall support cross-session memory retrieval for improved personalization. |
| FR-09 | The system shall provide administrative interfaces for agent configuration, interview types, knowledge-base content, and overview data. |
| FR-10 | The system shall support billing-related credit management through a Stripe-based workflow. |

These requirements were derived from the expected candidate and administrator journeys observed during system planning. Together they define a platform that is not only conversational but also operationally manageable and persistently data-driven.

## 3.3 Non-Functional Requirements

In addition to functional capabilities, the system must satisfy several non-functional quality attributes.

**Table 3.2 - Non-Functional Requirements**

| Category | Requirement |
|---|---|
| Performance | Voice interactions should remain responsive enough for natural turn-taking. |
| Scalability | The architecture should support multiple agent workers through room dispatch rather than hard-coding a single in-process bot. |
| Security | Candidate APIs should be authenticated; agent callbacks should be verified with a shared secret; common HTTP hardening should be applied. |
| Reliability | The system should handle database startup delay, shutdown gracefully, and protect against incomplete interview sessions. |
| Maintainability | The codebase should be modular, with separated frontend, backend, and agent concerns. |
| Observability | Runtime errors and LLM-related behavior should be traceable using monitoring and logging integrations. |
| Portability | The system should be runnable through Docker Compose with environment-based configuration. |

These requirements influence technology choices and module structure. For example, rate limiting, Helmet-based hardening, and graceful shutdown reflect security and reliability needs, while multi-service containerization supports portability and maintainability.

## 3.4 Use Case Diagrams

### 3.4.1 Candidate Use Cases

The candidate is the primary end user of the platform. Candidate-side use cases include account creation, profile management, resume upload, GitHub enrichment, interview initiation, and result review.

[Figure 3.1 here - Candidate Use Case Diagram]  
*Caption:* Figure 3.1 illustrates the major interactions available to a candidate user, starting from authentication and extending through profile setup, interview participation, and result review.  
[Convert diagram below into final figure]

```text
                     +----------------------+
                     |      Candidate       |
                     +----------------------+
                               |
     -------------------------------------------------------------
     |            |               |             |                 |
 [Sign In]   [Update Profile] [Upload Resume] [Start Interview] [View History]
                                  |                 |                 |
                           [Auto-fill Profile]   [Join Voice Room] [View Scorecard]
                                  |
                           [GitHub Enrichment]
```

### 3.4.2 Admin Use Cases

The administrator is responsible for managing system configuration and operational visibility. Admin use cases include managing agents, interview types, knowledge-base entries, activity logs, and overview dashboards.

[Figure 3.2 here - Admin Use Case Diagram]  
*Caption:* Figure 3.2 shows how administrative users interact with the operational side of VeriHire, including interview configuration, knowledge management, and monitoring.  
[Convert diagram below into final figure]

```text
                      +----------------------+
                      |        Admin         |
                      +----------------------+
                                |
   ------------------------------------------------------------------
   |              |                 |               |                |
[Manage Users] [Manage Agents] [Interview Types] [Knowledge Base] [View Logs]
                                                                  |
                                                          [Database Overview]
```

## 3.5 Data Flow Diagrams

### 3.5.1 Level 0 Data Flow

The Level 0 view represents the system as a high-level platform mediating between the candidate, the AI agent, and persistent data services.

[Figure 3.3 here - DFD Level 0]  
*Caption:* Figure 3.3 presents a Level 0 data flow in which the candidate interacts with the platform, which in turn coordinates profile data, voice interview processing, and result persistence.  
[Convert diagram below into final figure]

```text
Candidate  <---->  VeriHire Platform  <---->  AI Voice Agent
                       |
                       +----> Profile / Interview Data Stores
                       |
                       +----> Auth / Billing / External APIs
```

### 3.5.2 Level 1 Data Flow

The Level 1 view exposes the internal decomposition into frontend, backend, agent, and supporting data services.

[Figure 3.4 here - DFD Level 1]  
*Caption:* Figure 3.4 expands the platform into its key components: frontend, backend, voice agent, and storage/integration services.  
[Convert diagram below into final figure]

```text
Candidate Browser
      |
      v
Next.js Frontend
      |
      v
Core Backend API ------------------> Clerk
      |                              Stripe
      |                              LiveKit
      |
      +----> Neo4j
      +----> MongoDB
      +----> Qdrant
      |
      +<----> Python Voice Agent
```

## 3.6 Logical Data Model

The logical data model combines graph, document, and vector concepts.

### 3.6.1 Neo4j Graph Entities

The Neo4j model centers around a `User` node connected to skills, experience, education, and interviews. This structure reflects the fact that candidate data is best understood as a web of related entities rather than as a single flat document.

Typical nodes include:

- `User`
- `Skill`
- `Experience`
- `Education`
- `Interview`

Typical relationships include:

- `HAS_SKILL`
- `HAS_EXPERIENCE`
- `HAS_EDUCATION`
- `COMPLETED`

### 3.6.2 MongoDB Document Collections

MongoDB stores richer and more flexible documents such as:

- `InterviewSession`
- `VoiceAgentConfig`
- `InterviewType`
- `KnowledgeBaseEntry`
- activity log documents

This separation allows the system to retain graph-friendly profile structures in Neo4j while storing long-form, nested, or schema-flexible session artifacts in MongoDB.

### 3.6.3 Vector Records

The vector layer stores semantic search entries for interview summaries and similar contextual artifacts. Each vector record is associated with metadata such as user identity, topic, and content type. This supports filtered retrieval rather than raw nearest-neighbor search alone.

[Figure 3.5 here - Logical ER / Graph and Document Model]  
*Caption:* Figure 3.5 shows the logical combination of graph, document, and vector data layers used in VeriHire.  
[Convert diagram below into final figure]

```text
 (User) ----HAS_SKILL----> (Skill)
   |
   +----HAS_EXPERIENCE--> (Experience)
   |
   +----HAS_EDUCATION---> (Education)
   |
   +----COMPLETED-------> (Interview)

MongoDB:
  InterviewSession
  VoiceAgentConfig
  InterviewType
  KnowledgeBaseEntry
  ActivityLog

Qdrant:
  interview summary vectors
  contextual retrieval vectors
```

---

# Chapter 4 - System Design and Architecture

## 4.1 High-Level Architecture

VeriHire follows a multi-service architecture in which the responsibilities of presentation, business orchestration, and real-time AI interaction are separated into distinct runtime units. This choice improves maintainability, allows each part of the system to evolve independently, and reflects how modern AI-enabled applications are commonly structured in practice.

The first major subsystem is the **frontend**, implemented with Next.js. It is responsible for user-facing routes, authentication-aware rendering, interaction with LiveKit-based interview rooms, and an administrative UI for configuration and monitoring tasks. The frontend also includes an internal API proxy pattern that helps isolate the backend service from direct browser exposure.

The second subsystem is the **core backend**, implemented using Express and TypeScript. This service acts as the operational heart of the system. It manages REST APIs, integrates with authentication, coordinates database access, handles interview persistence, and exposes tool/webhook endpoints that the voice agent can call during conversations.

The third subsystem is the **voice agent**, implemented in Python using the LiveKit Agents SDK. It joins live rooms, listens to user speech, retrieves context, invokes dynamic tools, and responds in generated speech. Because the agent is separated from the backend, the platform can scale agent workers independently and keep the real-time media path specialized.

The supporting systems are just as important. Neo4j stores relationship-heavy profile information, MongoDB stores flexible interview and admin documents, and Qdrant supports semantic retrieval. Clerk provides authentication, Stripe supports billing, and Sentry/Langfuse provide monitoring visibility.

[Figure 4.1 here - High-Level Architecture]  
*Caption:* Figure 4.1 illustrates the overall VeriHire architecture, including frontend, backend, voice agent, databases, and external services.  
[Convert diagram below into final figure]

```text
                          +-------------------+
                          |   Candidate UI    |
                          |  Next.js Frontend |
                          +---------+---------+
                                    |
                         REST / Proxy|Requests
                                    v
                          +-------------------+
                          |  Core Backend API |
                          | Express + TS      |
                          +----+----+----+----+
                               |    |    |
                               |    |    +-------------> Stripe
                               |    +------------------> Clerk
                               +-----------------------> LiveKit Token / Dispatch
                               |
                ---------------------------------------------
                |                     |                     |
                v                     v                     v
             Neo4j                 MongoDB               Qdrant

                                    ^
                                    |
                          HTTP tool / context calls
                                    |
                          +-------------------+
                          | Python Voice Agent|
                          | LiveKit + OpenAI  |
                          +---------+---------+
                                    |
                               Real-time audio
                                    |
                                 LiveKit
```

## 4.2 Core Backend Design

### 4.2.1 Technology Stack

The core backend uses **Node.js 20**, **Express 5**, and **TypeScript 5**. This stack provides a strong combination of asynchronous API handling, type safety, and developer ergonomics. TypeScript is particularly valuable because the backend coordinates multiple integrations and data contracts, making static typing useful for controllers, services, request payloads, and response shaping.

Security and developer tooling are added through libraries such as `helmet`, `express-rate-limit`, `@clerk/express`, and `swagger-ui-express`. Error monitoring is integrated through Sentry initialization at server startup. This means that the backend is not a minimal toy server; it is structured as a production-conscious API layer.

### 4.2.2 Module Structure

The backend is organized into configuration, routing, controllers, services, middleware, and types. This separation reflects standard layered application design and helps keep HTTP concerns distinct from business logic.

[Figure 4.2 here - Core Backend Module Structure]  
*Caption:* Figure 4.2 shows the logical module decomposition of the backend source tree.  
[Convert diagram below into final figure]

```text
core/src/
├── config/       -> environment, database, swagger, sentry, livekit
├── routes/       -> auth, profile, interview, admin, webhooks, billing
├── controllers/  -> request handlers
├── services/     -> business logic and persistence coordination
├── middleware/   -> auth, logging, error handling
└── types/        -> shared request/response typing
```

This design is visible in the repository and is important for maintainability. Route modules expose API groups, controllers interpret requests, services coordinate the actual work, and configuration modules keep setup logic centralized.

### 4.2.3 Route and API Design

The backend mounts a set of route groups under `/api`. Verified route families in the repository include:

- `/api/auth`
- `/api/livekit`
- `/api/profile`
- `/api/interview`
- `/api/dashboard`
- `/api/sql`
- `/api/resume`
- `/api/topics`
- `/api/github`
- `/api/admin`
- `/api/agents`
- `/api/webhooks`
- `/api/billing`

This route grouping makes the API understandable both for frontend developers and for documentation generation. A health endpoint and root endpoint also exist to support service checks and developer introspection.

### 4.2.4 Service Layer Responsibilities

The backend service layer follows a clear distribution of concerns. Each service encapsulates domain-specific logic rather than mixing everything into controllers.

**Table 4.1 - Core Backend Service Responsibilities**

| Service | Main Responsibility |
|---|---|
| `AuthService` | User lookup, credit handling, and metadata synchronization |
| `ProfileService` | CRUD operations over candidate profile graph data |
| `InterviewService` | Save interview results, query history, and support semantic search |
| `ResumeService` | Parse uploaded resumes into structured profile information |
| `VectorService` | Manage vector upsert, search, and delete flows |
| `DashboardService` | Provide dashboard summary information |
| `AdminService` | Support knowledge-base search, activity visibility, and admin workflows |
| `GithubService` | Enrich profile context using GitHub-derived information |
| `LiveKitService` | Generate tokens and support room or agent orchestration |
| `MongoDBService` | Store sessions, logs, and flexible platform documents |

This service-oriented design keeps the backend extensible. As new capabilities are added, they can usually be placed into a domain service rather than spread across multiple controllers.

### 4.2.5 Database Strategy

VeriHire intentionally uses multiple database technologies because the stored data does not have a single uniform shape.

**Neo4j** is the primary graph store and is best suited for profile data, relationships, and interview linkage.  
**MongoDB** is used for flexible session records, admin-managed configuration, and log-style documents.  
**Qdrant** is used for semantic search when vector-based retrieval is enabled.  
**In-memory fallbacks** allow development to continue even when external vector infrastructure is not present.

This polyglot persistence approach is justified because candidate graphs, interview transcripts, and semantic embeddings have different access patterns. Using a single storage engine for all of them would either complicate the design or reduce feature quality.

### 4.2.6 Security Design

The backend applies multiple layers of security. Candidate-facing routes rely on Clerk middleware for authentication context. Common HTTP hardening is provided by Helmet, and API-wide request limiting is enforced with `express-rate-limit`. Production deployments can enable trusted proxy handling so that the backend receives correct client IP information even behind a reverse proxy.

The system also supports a shared secret header, `X-Agent-Secret`, for backend calls originating from the voice agent. This is critical because tool invocations and context retrieval happen server-to-server and should not be exposed as unauthenticated public endpoints.

Stripe integrations, where enabled, rely on raw request body access and signature verification. This is why the Express JSON middleware captures raw request content during body parsing. This is a subtle but important detail that shows the backend was designed with external webhook validation in mind.

## 4.3 Voice Agent Design

### 4.3.1 Technology Stack

The voice agent is implemented in Python and uses the LiveKit Agents runtime as the central orchestration framework. OpenAI is used for the language model and speech synthesis layers, while Deepgram is used for speech recognition. The agent also integrates a memory layer that can use Qdrant or cloud-based storage depending on environment configuration.

This stack is appropriate because the real-time audio and agent ecosystem around LiveKit is stronger in Python, while the backend's data and administrative concerns are comfortably handled in TypeScript. Splitting the implementation language by runtime responsibility is therefore a deliberate architectural choice rather than accidental fragmentation.

### 4.3.2 Room Parsing and Session Construction

The agent pipeline includes logic to parse LiveKit room names into structured metadata such as room type, user identity, and topic. This simplifies downstream decision-making because the agent can infer which kind of context and instructions to load as soon as it joins a room.

The session builder centralizes model defaults and configuration handling. Instead of scattering STT, LLM, and TTS choices across multiple modules, the system can resolve them once and create a coherent `AgentSession`. This also reduces the chance of mismatch between configured and runtime behavior.

[Figure 4.3 here - Voice Agent Runtime Pipeline]  
*Caption:* Figure 4.3 illustrates how the Python voice agent interprets room metadata, builds a session, retrieves context, and engages in live conversation.  
[Convert diagram below into final figure]

```text
Worker Start
   |
   v
Prewarm VAD
   |
Wait for LiveKit Dispatch
   |
Join Room -> Parse Room Name -> Load Agent Config -> Build Session
   |
Fetch Context / Memories / KB
   |
Candidate Speech -> STT -> LLM -> Tool Calls -> TTS -> Audio Response
   |
Persist End Result / Memory
```

### 4.3.3 GenericAgent and Dynamic Tooling

One of the strongest design features in VeriHire is the `GenericAgent` pattern. Instead of hard-coding all interview tools into fixed source logic, the agent can build tools dynamically from backend-managed configuration. Each tool is defined using a name, description, webhook endpoint, and parameter schema. At runtime, those definitions are converted into callable functions visible to the LLM.

This pattern allows interview behavior to be changed administratively without redeploying the agent code for every small prompt or tool adjustment. For example, a knowledge retrieval tool, profile update tool, or custom interview completion tool can be configured from stored backend data and activated by the agent when appropriate.

The implementation also injects context such as `userId`, `sessionId`, and `topic` into tool requests while keeping those fields out of the model-visible schema. This is a good design because it preserves a clean interface for the LLM while still giving the backend all information needed to process the tool call correctly.

### 4.3.4 Memory and Context Injection

Before starting the interview, the agent can retrieve prior context from the memory layer and append it to the instruction set. It can also fetch context from backend webhooks, such as profile context or knowledge-base content. This results in an interview experience that is more aware of the candidate's history and more aligned to the current interview topic.

The use of memory does not make the underlying model permanently stateful. Rather, it acts as a retrieval-supported augmentation layer. This is an important conceptual distinction. The LLM still reasons on the prompt it receives in the current session, but that prompt can be enriched with retrieved contextual information.

### 4.3.5 Agent Event Logging and Safeguards

The voice agent is also designed with operational safety in mind. It can log agent events back to the backend, including tool calls, context load actions, and incomplete interview situations. This improves observability and makes it easier to understand what happened during a session if something fails.

The webhook controller in the backend includes logic for ending interviews and recording incomplete sessions. This is important because AI-driven systems must handle partial failure gracefully. If an interview ends unexpectedly, the system should not silently lose all context or leave billing and state ambiguous.

## 4.4 Frontend Design

### 4.4.1 Candidate Experience

The frontend is built around a candidate journey that includes authentication, profile completion, resume upload, interview participation, and result review. Protected route groups help ensure that unauthenticated users are redirected appropriately. The frontend is also responsible for presenting the live interview room experience in a clean and understandable way.

Because the candidate is interacting with both REST APIs and real-time media, the frontend plays a dual role: it is both a classic web application and a real-time interaction client. This makes component organization and route protection especially important.

### 4.4.2 Administrative Experience

The admin section exposes management interfaces for interview agents, interview types, knowledge-base entries, user-related data, logs, and database overview functionality. These pages are important because they transform the platform from a one-off demo into a configurable system.

An admin interface is especially relevant in AI systems because prompts, knowledge bases, and tool definitions often need tuning over time. By moving that tuning surface into a dashboard, the platform becomes more maintainable and more flexible.

### 4.4.3 API Proxy Pattern

The Next.js frontend includes a catch-all API proxy route that forwards `/api/<path>` requests to the backend while injecting the Clerk bearer token server-side. This pattern reduces direct browser exposure to backend URLs and makes it easier to change backend deployment details without touching every client-side data-fetching call.

From an architecture standpoint, this is a smart design choice because it reduces CORS complexity and centralizes request forwarding logic in one place.

[Figure 4.4 here - Frontend Application Structure]  
*Caption:* Figure 4.4 summarizes the main structure of the frontend application, including candidate routes, admin routes, and proxy integration.  
[Convert diagram below into final figure]

```text
frontend/app/
├── (app)/        -> candidate protected pages
├── admin/        -> admin dashboard pages
├── api/[...path] -> backend proxy route
├── sign-in/      -> auth
├── sign-up/      -> auth
└── ui/           -> shared UI shells / page helpers
```

## 4.5 Deployment Architecture

The top-level Docker Compose configuration defines services for the frontend, core backend, voice agent, Neo4j, MongoDB, Qdrant, and Caddy. The database services can be grouped under a profile, and the services communicate over a shared Docker network.

This is an effective deployment model for academic demonstrations because it reduces setup complexity and expresses the system topology in a reproducible way. It also makes it easier to reason about service boundaries and environment dependencies.

[Figure 4.5 here - Deployment Topology with Docker Compose]  
*Caption:* Figure 4.5 shows the deployment-oriented view of VeriHire as a set of Docker services connected via a shared network.  
[Convert diagram below into final figure]

```text
                +------------- Caddy -------------+
                |                                 |
Internet -> Frontend (3000) <-> Core Backend (8000)
                                  |
                                  +----> Neo4j
                                  +----> MongoDB
                                  +----> Qdrant
                                  |
Voice Agent <--------------------> Core Backend
Voice Agent <--------------------> LiveKit Cloud / Server
```

## 4.6 Sequence Diagrams

### 4.6.1 User Registration and Profile Setup

[Figure 4.6 here - Registration and Profile Setup Sequence]  
*Caption:* Figure 4.6 shows how a user signs in, establishes application identity, and proceeds toward profile setup.  
[Convert diagram below into final figure]

```text
Candidate -> Frontend: Sign up / Sign in
Frontend -> Clerk: Authenticate user
Clerk -> Frontend: Session established
Frontend -> Backend: Authenticated profile fetch/update
Backend -> Neo4j/MongoDB: Create or update user-related records
Backend -> Frontend: Profile response
```

### 4.6.2 Resume Parsing Sequence

[Figure 4.7 here - Resume Parsing Sequence]  
*Caption:* Figure 4.7 presents the flow by which an uploaded resume is parsed and transformed into structured profile data.  
[Convert diagram below into final figure]

```text
Candidate -> Frontend: Upload resume
Frontend -> Backend: Multipart upload
Backend -> Parser Libraries: Extract text
Backend -> LLM: Convert raw text to structured data
Backend -> Neo4j/MongoDB: Save profile details
Backend -> Frontend: Return parsed result / success message
```

### 4.6.3 Voice Interview Execution Sequence

[Figure 4.8 here - Voice Interview Execution Sequence]  
*Caption:* Figure 4.8 illustrates the core interaction loop of the platform, including room access, agent dispatch, tool execution, and result persistence.  
[Convert diagram below into final figure]

```text
Candidate -> Frontend: Start interview
Frontend -> Backend: Request token / room setup
Backend -> LiveKit: Generate access / dispatch info
Frontend -> LiveKit: Join room
Voice Agent -> LiveKit: Join room as agent
Voice Agent -> Backend: Fetch context / tools
Candidate -> Voice Agent: Speak answer
Voice Agent -> STT/LLM/TTS: Process turn
Voice Agent -> Backend: Save progress / end interview
Backend -> DBs: Persist result
Backend/Agent -> Frontend: Completion signal
Frontend -> Candidate: Show results
```

### 4.6.4 Admin Configuration Sequence

[Figure 4.9 here - Admin Agent Configuration Sequence]  
*Caption:* Figure 4.9 shows how interview configuration is stored by an administrator and later consumed by the runtime voice agent.  
[Convert diagram below into final figure]

```text
Admin -> Frontend: Create/update agent config
Frontend -> Backend: Save config request
Backend -> MongoDB: Persist VoiceAgentConfig
Voice Agent -> Backend: Fetch config at session start
Backend -> Voice Agent: Return instructions, tools, models
Voice Agent -> Live interview: Use config at runtime
```

---

# Chapter 5 - Implementation

## 5.1 Development Environment Setup

The development environment of VeriHire combines JavaScript/TypeScript services and a Python runtime. This is a common and practical arrangement in AI-enabled systems where the main web application and the real-time media agent may be best served by different ecosystems.

The repository expects the following primary tools:

**Table 5.1 - Development Environment Summary**

| Component | Version / Requirement |
|---|---|
| Node.js | 20 or later |
| pnpm / npm | Modern package manager for frontend and backend dependencies |
| Python | 3.11 or later |
| Docker / Docker Compose | For multi-service local setup |
| Neo4j | Graph database |
| MongoDB | Document database |
| Qdrant | Vector database |
| LiveKit | Real-time communication backend |

Environment variables are documented at the repository root and within `core/`, `frontend/`, and `vivek/`. This is helpful for onboarding because each subsystem can be run independently or as part of the top-level Compose stack.

### 5.1.1 Hardware Requirements

For development and demonstration purposes, VeriHire does not require specialized hardware, but a moderately capable machine is recommended because multiple services may run simultaneously. The frontend, backend, voice agent, databases, and Docker containers together can consume noticeable memory and CPU resources during active testing.

A practical minimum hardware configuration for local use is:

- **Processor:** Dual-core 64-bit processor or higher
- **RAM:** 8 GB minimum, 16 GB recommended for smoother multi-service execution
- **Storage:** At least 10 GB of free disk space for project files, dependencies, Docker images, logs, and database volumes
- **Internet Connectivity:** Stable broadband connection for LiveKit, Clerk, OpenAI, Deepgram, and optional Stripe interactions
- **Audio Devices:** Working microphone and speaker/headset for live voice interviews

For a smoother development and demonstration experience, especially when Docker, browser tools, and multiple local services are active at once, a modern laptop or desktop with 16 GB RAM is preferable.

### 5.1.2 Software Requirements

The platform depends on both web-development and AI-runtime software components. The major software requirements are:

- **Operating System:** Linux, macOS, or Windows with Docker support
- **Node.js:** Version 20 or later
- **Package Manager:** `pnpm` or `npm` for frontend and backend dependency management
- **Python:** Version 3.11 or later for the voice agent service
- **Docker and Docker Compose:** Required for container-based full-stack execution
- **Web Browser:** A modern browser such as Google Chrome, Microsoft Edge, or Mozilla Firefox for frontend usage and voice room access
- **Git:** Recommended for cloning and version control operations

These requirements reflect the mixed-language nature of the project. The frontend and backend are part of the Node.js ecosystem, while the AI voice agent is implemented in Python.

### 5.1.3 System Requirements for Using VeriHire

In addition to local machine prerequisites, VeriHire depends on certain external services and runtime configuration values to function correctly.

The main system requirements are:

- **Clerk account and keys** for authentication
- **LiveKit server or cloud project** for real-time room creation and agent participation
- **OpenAI API key** for language and speech generation tasks
- **Deepgram API key** for speech-to-text processing
- **Neo4j database** for graph-based candidate and interview relationship storage
- **MongoDB database** for flexible session, log, and configuration storage
- **Qdrant vector database** for semantic search and memory-backed retrieval when enabled
- **Stripe configuration** if credit-based billing is being demonstrated
- **Shared agent secret** for secure communication between the Python agent and the backend

When some optional services such as Qdrant or Stripe are not configured, the platform can still operate in a reduced or development-friendly mode depending on the feature path being used. For example, the vector layer may fall back to an in-memory strategy when Qdrant is not provided.

### 5.1.4 Environment Configuration

The project uses environment variables extensively to keep secrets and deployment-specific values outside the codebase. The root `.env.example` file is intended for Docker Compose usage, while service-specific environment examples are provided inside the `core/`, `frontend/`, and `vivek/` directories for standalone development.

Before running the system, the developer should create a `.env` file from the provided example and fill in the required values, especially:

- Neo4j credentials
- Clerk keys
- LiveKit URL and API credentials
- OpenAI and Deepgram API keys
- shared `AGENT_SECRET`
- optional Qdrant, Stripe, Sentry, and mem0 values

This configuration step is essential because the services interact with multiple external systems and expect matching secrets across components.

### 5.1.5 Installation and Running Procedure

The platform can be run either as separate services or through Docker Compose.

#### A. Running Services Individually

1. Clone or download the repository.
2. Configure the required environment variables using the provided `.env.example` files.
3. Start the backend:

```bash
cd core
npm install
npm run dev
```

4. Start the frontend:

```bash
cd frontend
pnpm install
pnpm dev
```

5. Start the voice agent:

```bash
cd vivek
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py dev
```

6. Ensure Neo4j, MongoDB, and optional Qdrant are running and reachable by the configured URLs.

#### B. Running with Docker Compose

1. Copy the root environment example:

```bash
cp .env.example .env
```

2. Fill in all required values in `.env`.
3. Start the full application stack:

```bash
docker compose up --build
```

4. To also start local databases through the database profile:

```bash
docker compose --profile db up --build
```

5. Access the application:

- Frontend: `http://localhost:3000`
- Core backend API: `http://localhost:8000/api`
- Swagger docs: `http://localhost:8000/api-docs`

This running procedure makes VeriHire suitable both for local developer iteration and for guided project demonstration in a lab or evaluation setting.

## 5.2 Core Backend Implementation

### 5.2.1 Server Bootstrap

The backend bootstrap is implemented in `core/src/server.ts`. One of the first design decisions visible there is the early initialization of Sentry. This ensures that exceptions occurring during later startup phases can still be captured. After that, the Express app is configured with CORS, security headers, JSON parsing, request logging, Clerk middleware, route registration, API documentation, and global error handling.

The backend also initializes infrastructure in sequence. Neo4j connectivity is checked with retry logic because the database may not be immediately available when services start together under Docker Compose. MongoDB and Qdrant are then initialized. This startup sequencing is important in multi-container environments and reflects practical engineering awareness.

Graceful shutdown support is another strong aspect of the implementation. On `SIGINT` or `SIGTERM`, the backend closes the HTTP server and database connections before exiting. This behavior improves reliability and reduces the risk of leaving partially open connections during development or deployment restarts.

### 5.2.2 Authentication and User Management

Authentication is managed through Clerk. In the backend, Clerk middleware injects authentication context into incoming requests so that protected endpoints can reliably determine the current user. This allows candidate-facing APIs to operate with server-side trust rather than relying on client-only assumptions.

User management in VeriHire goes beyond simple login. The backend also needs to manage interview credits, metadata, and admin-aware behavior. The architecture therefore separates raw identity concerns from application-level user state. This is a good design because authentication providers are responsible for identity assurance, while the application remains responsible for domain-specific rules such as interview entitlements and role-based access.

### 5.2.3 Profile and Graph Operations

Profile management is centered around graph-based modeling. The backend stores candidate profile elements such as skills, education, and experience as connected graph entities. This is beneficial both for internal data consistency and for later context retrieval by the AI agent.

The profile layer also supports a more natural representation of candidate history than a single flat profile table would allow. A user can gain skills over time, accumulate experience records, and complete multiple interviews. The graph model allows each of these relationships to be preserved explicitly. When the backend fetches a "full profile", it is effectively materializing a connected view of the candidate's profile graph.

GitHub enrichment is an example of a useful secondary enhancement path. Rather than requiring candidates to enter every technology manually, the system can use source profile signals to supplement profile data. Even when enrichment is not perfect, it reduces profile friction and helps seed better interview context.

### 5.2.4 Resume Intelligence

Resume intelligence is a core usability feature because manually entering profile details is time-consuming. In VeriHire, the intended resume flow involves accepting PDF or DOCX uploads, extracting raw text, and converting that text into structured information using an LLM. The extracted information can then be persisted into the profile graph and related stores.

This flow is important from both a UX and an AI perspective. It lowers friction for the candidate and also improves the quality of interview context by ensuring the system starts with richer information. In many interview platforms, profile completeness is the difference between a generic interview and a targeted one.

### 5.2.5 Interview Lifecycle

Interview persistence is implemented through a service that writes to multiple stores. The `InterviewService` saves an interview into Neo4j as a connected `Interview` node and also persists richer session detail in MongoDB. If a summary is available, the system also indexes that summary into the vector layer.

This design reflects a thoughtful separation of data responsibilities. Graph data is useful for connected profile history and relationship traversal. Document data is useful for detailed question-answer records and flexible session storage. Vector data is useful for later similarity search and context retrieval. Rather than forcing all interview state into one model, the implementation stores each form of data where it is most useful.

The same service also supports pagination, retrieval of individual sessions, semantic search, and deletion. This means that the interview record is not merely written once and forgotten; it becomes part of an ongoing history and analysis surface.

### 5.2.6 Webhooks and Agent Tool Endpoints

The webhook controller provides a bridge between the voice agent and the backend. It exposes handlers for profile-building tools such as `saveBasicInfo`, `addSkill`, `addExperience`, and `addEducation`, along with interview-oriented actions such as `endInterview`, incomplete session recording, knowledge search, and context retrieval.

This implementation is important because it demonstrates how the AI agent remains integrated with core application logic rather than becoming an isolated sidecar. The agent can ask the backend to persist structured information, fetch context, or record lifecycle events, and those calls are protected with shared-secret-based server-to-server validation.

The webhook controller also logs important agent events through the MongoDB activity log layer. This enables better debugging and creates a historical record of how the agent behaved during sessions.

### 5.2.7 Billing with Stripe

Billing-related functionality allows the platform to operate on interview credits or similar usage entitlements. Stripe-related environment variables and route families are present in the repository, indicating a design in which successful checkout or billing events can be translated into application-level credit grants.

From a system-design perspective, billing is important because AI-driven voice interviews are not free to run. The inclusion of billing in the same backend that manages sessions and user state helps ensure that access control and consumption logic stay synchronized.

### 5.2.8 Documentation and Developer Experience

The backend exposes Swagger documentation via `/api-docs`, with a raw JSON specification available at `/api-docs.json`. This improves developer productivity and also makes the project easier to demonstrate academically. Instead of describing the API only in prose, the system can show an executable documentation surface.

This is especially useful in a college report because it provides tangible evidence that the backend is a real multi-endpoint system with explicit route groups and not a single hard-coded demo handler.

## 5.3 Voice Agent Implementation

### 5.3.1 Worker Lifecycle

The voice agent lifecycle begins before a candidate ever joins a room. The worker process pre-warms VAD resources so that the runtime does not pay repeated cold-start costs when rooms are dispatched. This reflects practical latency optimization and is especially relevant in live voice systems, where waiting for model initialization during the first utterance would degrade user experience.

Once dispatched to a room, the worker parses the room name, determines session type and topic, loads or resolves agent configuration, and starts the session. This setup path is concise and centralized, which keeps the runtime behavior understandable and testable.

### 5.3.2 Dynamic Tool System

The dynamic tool system is one of the strongest engineering aspects of the voice agent. Instead of embedding all interview logic in prompts, the agent is given explicit tool interfaces that it can call when it needs to save profile details, search knowledge, or end the interview. These tools are created from configuration records and converted into runtime callables.

This approach gives the platform a hybrid architecture: conversational reasoning happens in the LLM, but structured side effects happen through explicit backend tools. This is more reliable than asking the model to "pretend" persistence is happening, and it creates a more maintainable integration between AI behavior and application state.

### 5.3.3 Memory Integration

The agent attempts to retrieve relevant past memories during `on_enter` and append them to the active instructions. If such memories exist, the candidate's earlier interview context becomes part of the new session. After the interview concludes, new memory can be written back.

This is a lightweight but effective approach to continuity. It avoids building a custom long-term memory engine from scratch and instead composes a retrieval step into the live session lifecycle.

### 5.3.4 Context Providers and Knowledge Retrieval

The backend provides dedicated context-generating endpoints for profile and interview flows. For example, the agent can fetch profile context that includes candidate name, email, skills, education, and experience. It can also fetch interview context that includes topic information and relevant knowledge-base entries.

This is an important implementation detail because it keeps prompt assembly centralized on the backend side. The agent does not need direct access to every database or model-specific formatting rule. It simply requests the contextual material it needs and merges that into its runtime instructions.

### 5.3.5 Failure Handling and Session Finalization

A real-time interview system must account for failure conditions such as network drop, agent interruption, or incomplete session termination. VeriHire addresses this by providing a record-incomplete-interview webhook path and by ensuring that end-of-session persistence is not dependent on a purely ideal control path.

This is a sign of maturity in the system design. Many prototype AI apps assume that the happy path always completes. VeriHire acknowledges that interviews may fail partway through and includes mechanisms to preserve minimal outcome information instead of losing the session entirely.

## 5.4 Frontend Implementation

### 5.4.1 Authentication and Protected Routing

The frontend uses Clerk for authentication and route protection. This allows the platform to distinguish public authentication pages from protected application pages. Because the frontend is built with the App Router model, it can use server-side knowledge of authentication state to decide whether a user should be redirected or allowed into a route.

This pattern improves both security and UX. Unauthorized access attempts are handled consistently, and the frontend can personalize views based on the user's authenticated state without relying entirely on client-side checks.

### 5.4.2 Candidate Interview Page

The candidate interview page is where the most visible value of the platform appears. This page handles room access, LiveKit connectivity, audio participation, and transcript or state display. It is responsible for transforming the complex backend-agent-room architecture into a smooth and understandable experience for the end user.

Because the interview is voice-driven, the frontend must coordinate not only API state but also real-time room state. It needs to know whether the candidate is connected, whether the agent is present, and whether a completion signal has been emitted. This makes it a richer UI than a standard CRUD page.

### 5.4.3 Profile Management Page

The profile page gives candidates a central place to edit their details, upload resumes, and enrich their background before an interview. In interview systems, profile completion matters because the quality of the AI interaction depends significantly on the quality of the context available to it.

By pairing manual profile editing with automated resume and GitHub enrichment, VeriHire reduces the amount of repetitive data entry while still allowing user correction and oversight.

### 5.4.4 Admin Dashboard

The admin dashboard transforms the project from a candidate-only experience into a configurable platform. Administrators can manage agent settings, knowledge-base content, and operational views. This is especially valuable in AI-based systems because it allows iterative tuning without source-code changes to every part of the runtime.

From an academic perspective, the admin dashboard is also useful because it demonstrates that the system is not just a single scripted interview flow. It is intended to be configured, monitored, and extended.

## 5.5 Testing Strategy

The repository includes unit and service-level tests for backend services such as LiveKit integration, MongoDB service behavior, vector service behavior, and topics logic. The Python agent also has a `tests/` directory and uses pytest-oriented tooling. This indicates that the project was not developed purely through manual trial and error.

Testing in a project like VeriHire occurs at multiple levels:

- service-level unit tests for core modules,
- controller and middleware tests for backend behavior,
- agent-level tests for room/session logic where possible,
- integration testing through running cooperating services,
- manual end-to-end validation for the voice conversation loop.

Because voice AI systems depend on external providers, some aspects of behavior are more practical to verify through smoke testing and instrumentation than through complete deterministic unit tests. This is normal for modern AI-integrated applications.

## 5.6 Code Quality and Tooling

The codebase benefits from TypeScript typing, clear module boundaries, environment example files, and explicit service structure. Monitoring and tracing integrations such as Sentry and Langfuse show that the project is aware of operational concerns beyond local development. This is valuable because AI applications often become difficult to debug without strong instrumentation.

The use of separate README and environment reference files also improves maintainability and reproducibility. Overall, the repository structure reflects a project that is designed to be understood, extended, and demonstrated by other developers.

---

# Chapter 6 - Results and Screenshots

This chapter is designed to be completed with real screenshots from the running application. The placeholders below are intentionally specific so that the final report looks polished and complete with minimal extra writing.

## 6.1 Candidate-Side Screens

[Insert Screenshot: Sign-in page]  
*What to capture:* The Clerk-backed sign-in screen with app branding visible.  
*Suggested caption:* Figure 6.1 shows the candidate sign-in page through which authenticated access to the VeriHire platform begins.

[Insert Screenshot: Candidate profile page before resume upload]  
*What to capture:* A mostly empty or partially filled profile state with editable fields visible.  
*Suggested caption:* Figure 6.2 shows the profile management interface before AI-assisted enrichment, highlighting the editable candidate information structure.

[Insert Screenshot: Candidate profile page after resume upload]  
*What to capture:* Populated skills, education, or experience fields after parsing.  
*Suggested caption:* Figure 6.3 illustrates the profile interface after resume-based extraction and structured profile enhancement.

[Insert Screenshot: Interview topic selection or interview start page]  
*What to capture:* Any screen where the user chooses or begins an interview workflow.  
*Suggested caption:* Figure 6.4 shows the interview initiation interface used to begin a live AI-driven technical interview.

[Insert Screenshot: Live interview room]  
*What to capture:* The active room UI with microphone or participant state and any visible transcript/chat indicators.  
*Suggested caption:* Figure 6.5 shows the live voice interview room where the candidate and AI agent interact in real time.

[Insert Screenshot: Post-interview scorecard]  
*What to capture:* Overall score, summary, and question-wise feedback if available.  
*Suggested caption:* Figure 6.6 presents the structured interview result view, including summary and evaluative feedback.

[Insert Screenshot: Interview history page]  
*What to capture:* List of previous interviews with timestamps, topics, or scores.  
*Suggested caption:* Figure 6.7 shows the interview history page through which the candidate can revisit previous sessions.

## 6.2 Admin-Side Screens

[Insert Screenshot: Admin dashboard home]  
*What to capture:* Any overview screen that conveys administrative control or metrics.  
*Suggested caption:* Figure 6.8 shows the administrator dashboard used to manage and monitor the platform.

[Insert Screenshot: Agent configuration editor]  
*What to capture:* Model selections, instructions, or tools list if visible.  
*Suggested caption:* Figure 6.9 shows the interface for defining or editing a configurable interview agent.

[Insert Screenshot: Interview type manager]  
*What to capture:* Topic definitions or interview-type list view.  
*Suggested caption:* Figure 6.10 illustrates the management view for interview type definitions and associated metadata.

[Insert Screenshot: Knowledge-base management]  
*What to capture:* Creation or editing interface for knowledge entries.  
*Suggested caption:* Figure 6.11 shows the knowledge-base administration screen used to supply contextual content to the AI interviewer.

[Insert Screenshot: Activity log or operational logs page]  
*What to capture:* Agent events, API actions, or system logs.  
*Suggested caption:* Figure 6.12 presents an operational activity view that helps trace important platform events.

[Insert Screenshot: Database overview or room overview]  
*What to capture:* Any screen showing database counts, labels, participants, or platform status.  
*Suggested caption:* Figure 6.13 shows an operational overview screen for platform health and data visibility.

## 6.3 API Documentation Screenshot

[Insert Screenshot: Swagger UI at /api-docs]  
*What to capture:* The route groups or example endpoint list in Swagger UI.  
*Suggested caption:* Figure 6.14 shows the automatically generated API documentation exposed by the core backend for development and verification.

## 6.4 Performance and Observed Results

The most important result of VeriHire is not a benchmark in isolation but the successful integration of multiple technologies into a coherent real-time workflow. The platform demonstrates that a browser-based candidate can authenticate, join a live room, interact with a voice agent, and receive persistent structured results stored across multiple backends.

Observed performance should be summarized using whichever measurements are available during final submission. Good candidate metrics include:

- approximate time from starting an interview to joining a room,
- perceived response delay between candidate utterance and agent response,
- resume parsing success on sample documents,
- history retrieval correctness,
- semantic search usefulness in retrieving similar interviews.

If exact measurements are available from logs, Langfuse traces, or manual stopwatch testing, they can be added here as a table. If not, the report can still document observed system responsiveness in qualitative but disciplined language.

## 6.5 Test Results Summary

The final report should include screenshots or copied console summaries from:

- backend test runs,
- Python agent test runs,
- any manual smoke-test script execution,
- successful startup of the Docker Compose environment.

Suggested write-up text:

The testing process showed that the platform's backend services, agent-side logic, and multi-service startup workflow behaved as expected under the validated scenarios. Backend service tests supported confidence in persistence and integration logic, while agent-side tests and manual end-to-end checks helped confirm that the live interview workflow could execute coherently across service boundaries.

---

# Chapter 7 - Discussion and Analysis

## 7.1 Achievement of Project Objectives

The primary objective of VeriHire was to build a voice-driven AI interview platform that could conduct technical interviews while preserving structured candidate data and historical context. This objective was substantially achieved through the successful integration of a frontend application, a backend service layer, and a Python-based voice agent connected via LiveKit.

The objective of enabling real-time interaction was addressed through the use of speech recognition, live room infrastructure, and synthesized speech output. The objective of storing structured outcomes was addressed through the combined use of Neo4j, MongoDB, and a vector retrieval layer. The objective of configurability was addressed through the admin- and backend-managed design of agent tools and interview metadata.

Not every possible future extension is present, and some areas remain better described as evolving design directions rather than fully mature product features. However, the implemented system clearly demonstrates the core thesis of the project: that AI-driven technical interviews can be operationalized in a structured, extensible, and developer-friendly architecture.

## 7.2 Technical Challenges and Solutions

**Table 7.1 - Technical Challenges and Solutions**

| Challenge | Solution Applied |
|---|---|
| Maintaining conversational responsiveness in a live interview | Use of a room-based agent model, pre-warmed resources, and purpose-built STT/TTS providers |
| Preserving structure across flexible profile and interview data | Use of graph storage for relationships and document storage for flexible session details |
| Providing meaningful cross-session continuity | Retrieval-backed memory injection at session start |
| Preventing silent failure when an interview ends unexpectedly | Incomplete-session recording and event logging paths |
| Making AI behavior configurable rather than hard-coded | Dynamic tool creation from backend-managed configuration |
| Managing multiple service dependencies in development | Docker Compose-based service topology and environment examples |

The presence of these challenges highlights that the project required more than a basic web application design. It involved orchestration across asynchronous services, real-time media workflows, AI providers, and multiple storage models.

## 7.3 Strengths of the Proposed System

VeriHire offers several strengths compared with simpler AI demo systems.

First, it is architecturally modular. The separation of frontend, backend, and voice agent layers means that changes in one subsystem do not necessarily require redesigning the others. Second, it is data-conscious. The use of graph, document, and vector layers shows thoughtful matching between data shape and storage model. Third, it is operationally grounded. Monitoring, Docker configuration, and admin interfaces make it more realistic than a one-off prototype script.

Another important strength is configurability. By allowing interview behavior and context to be influenced through backend-managed settings and tools, the system moves closer to a reusable platform rather than a fixed single-purpose demo.

## 7.4 Limitations

Like any engineering project, VeriHire has limitations that should be acknowledged honestly.

The quality of the live interview depends partly on third-party AI providers for speech and language processing. This means that latency and output quality can vary with network conditions or external service behavior. The system also focuses on audio-first interviews and does not attempt to interpret candidate facial expressions, camera feeds, or other video-based signals.

Although semantic search and memory support are present in the architecture, overall retrieval quality depends on the vectorization strategy and stored content quality. Likewise, while structured evaluations are generated, the system should not be treated as a final autonomous hiring decision-maker. Human oversight remains important, especially in real hiring contexts where fairness, bias, and interpretability matter.

## 7.5 Comparison with Existing Solutions

**Table 7.2 - Comparison with Existing Solutions**

| Feature | VeriHire | HireVue | Interviewing.io |
|---|---:|---:|---:|
| Real-time AI voice interviewer | Yes | Limited / No live LLM agent style | No |
| Self-hostable architecture | Yes | No | No |
| Graph-based candidate model | Yes | No | No |
| Cross-session memory support | Yes | Limited | No |
| Admin-driven configurable agent tools | Yes | Limited / N.A. | N.A. |

This comparison is not intended as a market claim of complete superiority, but rather as a way to show the niche and contribution of VeriHire. The system is especially differentiated by the combination of voice interaction, backend-driven configurability, and structured persistence.

---

# Chapter 8 - Conclusion and Future Work

## 8.1 Conclusion

This project presented the design and development of **VeriHire**, an AI-powered real-time technical interview platform that combines modern web development, real-time communication, and AI-assisted conversation in a single integrated system. The platform demonstrates that it is feasible to conduct structured, voice-driven technical interviews through an AI agent while retaining persistent candidate profiles, interview histories, and configurable runtime behavior.

The architecture of VeriHire is one of its main strengths. By separating the browser experience, business API layer, and voice agent runtime, the platform remains modular and easier to evolve. The use of Neo4j, MongoDB, and Qdrant reflects a deliberate approach to matching data storage models to application needs. The inclusion of authentication, billing, logging, and documentation features further moves the system beyond a narrow prototype and toward a practical platform design.

From an academic perspective, the project demonstrates the integration of multiple advanced areas of computing: full-stack development, graph databases, API engineering, real-time media, voice AI, prompt-driven tooling, and observability. The final system provides a strong example of applied AI engineering in a domain with real-world relevance.

## 8.2 Future Enhancements

Several meaningful improvements can extend the capabilities of VeriHire in the future.

1. **Neural Embeddings for Better Retrieval:**  
   A more advanced embedding strategy could improve the relevance of semantic search and memory retrieval.

2. **Live Coding Sandbox Integration:**  
   Integrating a code execution platform such as Judge0 would enable the interviewer to evaluate actual program output and problem-solving behavior.

3. **Multilingual Support:**  
   Extending the voice pipeline to support more languages would make the platform more inclusive and globally usable.

4. **Video-Based Interviewing Extensions:**  
   Future work could introduce optional video-based presence or proctoring, though this would also raise additional privacy considerations.

5. **Analytics and Benchmarking:**  
   Admin dashboards could be extended to compare anonymized candidate scores, topic trends, or longitudinal learning patterns.

6. **More Advanced Evaluation Rubrics:**  
   Structured rubric engines could improve consistency in question-level scoring and make human review more reliable.

7. **Mobile Client Support:**  
   A mobile application could make interview participation more accessible in low-desktop-availability contexts.

These future directions indicate that VeriHire is a foundation rather than an endpoint. The current system demonstrates feasibility and architectural soundness, while the roadmap points toward deeper AI capability and product maturity.

---

# References

Format these in the final submission using the department's preferred IEEE style. The entries below are written in a citation-ready starting format and can be polished during final formatting.

[1] OpenAI, "GPT-4 Technical Report," 2023. [Online]. Available: [Insert official link if required].

[2] LiveKit Inc., "LiveKit Agents SDK Documentation," 2024. [Online]. Available: [Insert official documentation link].

[3] Deepgram, "Nova-3 Speech-to-Text Documentation," 2024. [Online]. Available: [Insert official documentation link].

[4] Neo4j Inc., "Neo4j Graph Database Manual v5," 2023. [Online]. Available: [Insert official documentation link].

[5] Qdrant, "Qdrant Vector Search Engine Documentation," 2024. [Online]. Available: [Insert official documentation link].

[6] mem0.ai, "mem0: The Memory Layer for AI Agents," 2024. [Online]. Available: [Insert official documentation link].

[7] Clerk Inc., "Clerk Authentication Documentation," 2024. [Online]. Available: [Insert official documentation link].

[8] A. Vaswani et al., "Attention Is All You Need," in *Advances in Neural Information Processing Systems*, 2017.

[9] T. Brown et al., "Language Models are Few-Shot Learners," in *Advances in Neural Information Processing Systems*, 2020.

[10] P. Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks," in *Advances in Neural Information Processing Systems*, 2020.

[11] World Wide Web Consortium, "WebRTC 1.0: Real-Time Communication Between Browsers," 2021. [Online]. Available: [Insert official standard link].

[12] Stripe Inc., "Stripe Payments API Documentation," 2024. [Online]. Available: [Insert official documentation link].

[13] Sentry, "Error Monitoring Documentation," 2024. [Online]. Available: [Insert official documentation link].

[14] Langfuse, "LLM Observability with OpenTelemetry," 2024. [Online]. Available: [Insert official documentation link].

[15] Vercel, "Next.js App Router Documentation," 2024. [Online]. Available: [Insert official documentation link].

[16] K. Nasr et al., "Experiences Building a Production LLM Application," 2024. [Insert venue / publisher if required].

[17] A. Babic et al., "AI in Recruitment: A Systematic Literature Review," [Insert journal details if required], 2023.

[18] Express.js, "Express Documentation," 2024. [Online]. Available: [Insert official documentation link].

[19] React Team, "React Documentation," 2024. [Online]. Available: [Insert official documentation link].

[20] MongoDB, "MongoDB Manual," 2024. [Online]. Available: [Insert official documentation link].

---

# Appendices

## Appendix A - Project Repository Structure

The repository is organized into three principal implementation layers supported by shared configuration and documentation files.

```text
backend-v2/
├── core/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── types/
│   ├── scripts/
│   ├── .env.example
│   └── README / setup files
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── public/
│   ├── styles/
│   └── .env.example
├── vivek/
│   ├── agent/
│   ├── tests/
│   ├── generic_agent.py
│   ├── pipeline.py
│   └── .env.example
├── docs/
│   ├── major-project-report.md
│   └── major-project-report-outline.md
├── docker-compose.yml
├── .env.example
├── deploy.sh
├── manage-heroku.sh
└── README.md
```

This structure communicates the intended separation of concerns across web interface, API orchestration, and AI runtime logic.

## Appendix B - Environment Variable Reference

The project uses environment-driven configuration across all major services. Table A.1 summarizes the most important categories.

**Table A.1 - Environment Variable Summary**

| Category | Examples | Purpose |
|---|---|---|
| Authentication | `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Candidate login and protected routes |
| LiveKit | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Real-time room access and dispatch |
| Voice AI | `OPENAI_API_KEY`, `DEEPGRAM_API_KEY` | LLM, TTS, and STT |
| Backend Security | `AGENT_SECRET` | Server-to-server validation for agent and related calls |
| Databases | `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `MONGODB_URI`, `QDRANT_URL` | Storage and retrieval layers |
| Billing | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Credit purchase and webhook verification |
| Monitoring | `SENTRY_DSN`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` | Error tracking and LLM observability |
| Deployment | `FRONTEND_URL`, `NEXT_PUBLIC_APP_URL`, `DOMAIN`, `API_DOMAIN` | URL construction and deployment-time routing |
| Memory | `MEM0_API_KEY` | Optional managed memory backend |

### B.1 Root `.env.example`

The root environment file is intended for Docker Compose and centralizes all service-level variables in one place. It includes Neo4j, Clerk, LiveKit, OpenAI, Deepgram, Stripe, domain, Qdrant, and mem0 variables.

### B.2 `core/.env.example`

The core backend environment file focuses on server port, CORS origin, Neo4j credentials, Clerk secret, LiveKit values, agent secret, and Sentry integration.

### B.3 `frontend/.env.example`

The frontend environment file includes backend URL, LiveKit configuration, Clerk values, and app-specific public variables needed for browser behavior and redirect flows.

### B.4 `vivek/.env.example`

The voice agent environment file includes LiveKit credentials, OpenAI and Deepgram keys, backend URL, agent secret, optional Qdrant URL, and optional mem0 API key.

## Appendix C - API Endpoint Reference

The core backend exposes route families under `/api`. Based on the repository structure, the primary endpoint groups are:

- `/api/auth`
- `/api/livekit`
- `/api/profile`
- `/api/interview`
- `/api/dashboard`
- `/api/sql`
- `/api/resume`
- `/api/topics`
- `/api/github`
- `/api/admin`
- `/api/agents`
- `/api/webhooks`
- `/api/billing`
- `/api/health`
- `/api/`

For the final submission, this appendix can be expanded using the generated Swagger documentation available at `/api-docs` and `/api-docs.json`. A screenshot of that documentation is already recommended in Chapter 6.

## Appendix D - Database Schema Notes

### D.1 Neo4j Schema Narrative

The Neo4j layer models a candidate as a `User` node connected to skills, experience entries, education entries, and interviews. This makes relationship traversal straightforward and aligns with the platform's need to build holistic candidate context.

### D.2 MongoDB Schema Narrative

MongoDB stores flexible, document-oriented data such as interview sessions, question arrays, configuration documents, knowledge-base entries, and activity logs. These records benefit from document storage because their shape may vary slightly across workflows or evolve over time.

### D.3 Qdrant Record Narrative

The vector layer stores embeddings and metadata used for semantic retrieval. Typical metadata may include user identity, topic, and record type. This helps constrain search results to the relevant user's prior interview history or other contextual subsets.

## Appendix E - Agent Tool Configuration JSON Shape

The dynamic tool system relies on backend-managed tool definitions. A representative configuration shape is shown below.

```json
{
  "name": "end_interview",
  "description": "Save the completed interview and return a completion message.",
  "webhookUrl": "http://core:8000/api/webhooks/interview/end",
  "parameters": {
    "type": "object",
    "properties": {
      "score": { "type": "number" },
      "summary": { "type": "string" },
      "questions_asked": {
        "type": "array"
      }
    }
  }
}
```

At runtime, internal values such as `userId`, `sessionId`, and `topic` are injected by the agent rather than exposed to the LLM as visible schema fields.

## Appendix F - Docker Compose Configuration Listing

The top-level Compose file includes the following key services:

- `frontend`
- `core`
- `agent`
- `neo4j`
- `mongodb`
- `qdrant`
- `caddy`

The Compose file also defines persistent volumes for database storage and a shared Docker network for service-to-service communication. This allows the entire platform to be launched from a single orchestration file during development or demonstration.

## Appendix G - Sample Interview Scorecard Output

The following sample shows how an interview result may be represented in a structured form.

```json
{
  "topic": "data structures",
  "score": 82,
  "summary": "The candidate demonstrated strong understanding of arrays, hashing, and tree traversal, but required prompting when discussing graph complexity and trade-offs.",
  "details": [
    {
      "question": "Explain the difference between BFS and DFS.",
      "answer": "The candidate explained traversal order, queue vs stack usage, and common applications.",
      "rating": 4,
      "feedback": "Good conceptual clarity with acceptable handling of complexity analysis."
    },
    {
      "question": "When would you choose a hash map over a tree map?",
      "answer": "The candidate compared average-case performance and ordering guarantees.",
      "rating": 4,
      "feedback": "Clear trade-off reasoning, though discussion of collision handling could be deeper."
    }
  ]
}
```

## Appendix H - Selected Source Code Listings

The following files are suitable for inclusion as printed code listings in the final report:

1. `core/src/server.ts` - illustrates backend bootstrap, middleware setup, docs exposure, and graceful shutdown.
2. `core/src/services/interview.service.ts` - illustrates persistence coordination across Neo4j, MongoDB, and vector indexing.
3. `core/src/controllers/webhook.controller.ts` - illustrates agent tool endpoints and context retrieval logic.
4. `vivek/generic_agent.py` - illustrates dynamic tool creation and session-aware agent behavior.
5. `vivek/pipeline.py` - illustrates room parsing and voice session construction.
6. `frontend/app/api/[...path]/route.ts` - illustrates the backend proxy pattern used by the frontend.

For a polished submission, these listings should be copied into an appendix with syntax highlighting or formatted code blocks in the final document editor.

---

## Estimated Report Length

The following estimate shows how this report can comfortably expand into an 80-page submission once pasted into a word processor with normal academic formatting, screenshots, figures, front matter, references, and appendices.

**Table 8.1 - Estimated Report Length**

| Section | Approximate Pages |
|---|---:|
| Title page, certificate, declaration, acknowledgement, abstract | 5-6 |
| Chapter 1 - Introduction | 7-8 |
| Chapter 2 - Literature Review | 8-10 |
| Chapter 3 - Analysis and Requirements | 8-9 |
| Chapter 4 - Design and Architecture | 12-15 |
| Chapter 5 - Implementation | 12-15 |
| Chapter 6 - Results and Screenshots | 8-10 |
| Chapter 7 - Discussion and Analysis | 5-6 |
| Chapter 8 - Conclusion and Future Work | 3-4 |
| References | 2-3 |
| Appendices | 8-10 |
| **Total** | **78-96 pages depending on formatting and screenshots** |

This estimate intentionally leaves enough room for institution-specific formatting, larger screenshots, and diagram pages without risking an under-length submission.

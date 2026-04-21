# VeriHire - AI-Powered Technical Interview Platform

## Submission Planning Map

This file is the **short companion** to [docs/major-project-report.md](./major-project-report.md).  
Use it as a final checklist while preparing the Word or Google Docs submission.

Personalization placeholders used throughout the report:

- `[Student Name(s)]`
- `[Roll Number(s)]`
- `[Guide Name]`
- `[College Name]`
- `[University Name]`
- `[Year]`
- `[Insert Screenshot: ...]`
- `[Convert diagram below into final figure]`

---

## Front Matter Checklist

### Title Page

- Add project title
- Add student names and roll numbers
- Add guide name and designation
- Add department, college, university, and academic year

### Certificate and Declaration

- Replace placeholder names
- Add signatures if required
- Add date and place
- Match college-prescribed wording if the format is fixed

### Acknowledgement and Abstract

- Personalize acknowledgement with real faculty names
- Keep abstract within 1-2 pages after formatting

### TOC, Figures, Tables

- Generate Table of Contents automatically in Word/Docs
- Generate List of Figures and List of Tables after adding captions

---

## Chapter Plan

### Chapter 1 - Introduction

- **Purpose:** Present the problem, motivation, objectives, scope, and report structure
- **Target length:** 7-8 pages
- **Needed visuals/tables:** none mandatory
- **Final check:** Make sure the problem statement sounds specific to technical interviews, not generic AI hiring

### Chapter 2 - Literature Review

- **Purpose:** Show academic grounding in automated interviews, LLMs, voice AI, graph databases, semantic retrieval, memory, and WebRTC
- **Target length:** 8-10 pages
- **Needed visuals/tables:** optional comparison table if desired
- **Final check:** Ensure citations are polished into your final IEEE format

### Chapter 3 - System Analysis and Requirements

- **Purpose:** Present feasibility, requirements, use cases, DFDs, and logical schema
- **Target length:** 8-9 pages
- **Needed figures:** Candidate use case, Admin use case, DFD Level 0, DFD Level 1, Logical data model
- **Needed tables:** Functional requirements, Non-functional requirements
- **Final check:** Convert all text diagrams into final clean figures

### Chapter 4 - System Design and Architecture

- **Purpose:** Explain architecture, backend design, frontend design, voice agent design, deployment, and sequence flows
- **Target length:** 12-15 pages
- **Needed figures:** High-level architecture, backend structure, voice pipeline, frontend structure, deployment topology, 4 sequence diagrams
- **Needed tables:** Core backend service responsibilities
- **Final check:** Keep all implementation claims aligned with the repo

### Chapter 5 - Implementation

- **Purpose:** Describe how the verified repo pieces are implemented across backend, frontend, agent, persistence, and tooling
- **Target length:** 12-15 pages
- **Needed tables:** Development environment summary, optional system requirement table
- **Needed visuals:** optional code listing callouts
- **Must include in 5.1:** hardware requirements, software requirements, system/service requirements, environment setup, installation and running procedure
- **Final check:** Do not overclaim features that are only partially present; frame uncertain items as design-supported or future extension

### Chapter 6 - Results and Screenshots

- **Purpose:** Show real application screens, API docs, and testing/performance observations
- **Target length:** 8-10 pages
- **Needed screenshots:** sign-in, profile before/after resume, interview start, live room, scorecard, history, admin dashboard, agent config, interview type, knowledge base, logs, overview, Swagger UI
- **Final check:** Use consistent captions like "Figure 6.x ..."

### Chapter 7 - Discussion and Analysis

- **Purpose:** Evaluate achievement of objectives, strengths, limitations, and comparison with alternatives
- **Target length:** 5-6 pages
- **Needed tables:** Technical challenges and solutions, Comparison with existing solutions
- **Final check:** Keep this chapter analytical, not repetitive

### Chapter 8 - Conclusion and Future Work

- **Purpose:** Close the report and highlight future improvements
- **Target length:** 3-4 pages
- **Needed visuals/tables:** none required
- **Final check:** Keep future work realistic and logically connected to the current platform

---

## Figure Checklist

### Required converted diagrams

- Figure 3.1 - Candidate Use Case Diagram
- Figure 3.2 - Admin Use Case Diagram
- Figure 3.3 - DFD Level 0
- Figure 3.4 - DFD Level 1
- Figure 3.5 - Logical Data Model
- Figure 4.1 - High-Level Architecture
- Figure 4.2 - Core Backend Module Structure
- Figure 4.3 - Voice Agent Runtime Pipeline
- Figure 4.4 - Frontend Application Structure
- Figure 4.5 - Deployment Topology
- Figure 4.6 - Registration and Profile Setup Sequence
- Figure 4.7 - Resume Parsing Sequence
- Figure 4.8 - Voice Interview Execution Sequence
- Figure 4.9 - Admin Agent Configuration Sequence

### Required screenshots

- Sign-in page
- Profile page before resume upload
- Profile page after resume upload
- Interview start or topic selection page
- Live interview room
- Interview scorecard/result page
- Interview history page
- Admin dashboard
- Agent configuration page
- Interview type manager
- Knowledge-base page
- Activity log page
- Database/room overview page
- Swagger UI page

---

## Table Checklist

- Table 3.1 - Functional Requirements
- Table 3.2 - Non-Functional Requirements
- Table 4.1 - Core Backend Service Responsibilities
- Table 5.1 - Development Environment Summary
- Table 7.1 - Technical Challenges and Solutions
- Table 7.2 - Comparison with Existing Solutions
- Table A.1 - Environment Variable Summary
- Table 8.1 - Estimated Report Length

---

## Appendix Checklist

### Appendix A

- Keep repository tree readable
- Limit depth if the printed report becomes too long

### Appendix B

- Verify env variable names against:
  - root `.env.example`
  - `core/.env.example`
  - `frontend/.env.example`
  - `vivek/.env.example`

### Appendix C

- Optionally export Swagger JSON and attach a cleaner route table if your guide expects it

### Appendix D

- Add final diagram versions for Neo4j and MongoDB schema views if desired

### Appendix E

- Keep the sample JSON readable and formatted

### Appendix F

- If your college allows, include a trimmed compose listing instead of the entire file

### Appendix G

- Keep the sample scorecard consistent with the interview flow described in the report

### Appendix H

- Choose 3-6 code listings only
- Prefer core bootstrap, interview service, webhook/controller logic, agent tool builder, pipeline, and frontend proxy

---

## Final Submission Checklist

- Replace all personal and institution placeholders
- Convert all text diagrams into final visual figures
- Insert all screenshots
- Apply figure numbering and captions consistently
- Apply table numbering and captions consistently
- Generate TOC, List of Figures, and List of Tables
- Check margins, line spacing, font, page numbering, and heading styles
- Verify references are formatted in final IEEE style
- Run one final pass to ensure no planned feature is described as already fully implemented unless the repo supports it
- Export to PDF and check pagination before printing or uploading

---

## Practical Advice Before Submission

- If the report looks short after pasting, increase figure size and place sequence diagrams on dedicated pages.
- If the report looks too long, move long code listings and environment tables deeper into the appendices.
- Keep Chapter 4 and Chapter 5 visually rich with figures, because architecture and implementation pages usually strengthen the presentation quality of software project reports.

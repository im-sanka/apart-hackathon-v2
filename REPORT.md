# AI Unified Dashboard for Biosecurity

## Project Summary

AI Unified Dashboard for Biosecurity is a Next.js application for biosafety and biosecurity situational awareness. The project combines a polished operational dashboard with a guided multi-agent workflow that helps a user convert free-text biosafety context into structured risk outputs: intake facts, follow-up questions, a risk score, incident category, provisional risk group, notification priority, and a final routing decision.

The goal is not to replace trained biosafety officers. Instead, the application acts as a decision-support cockpit: it organizes available information, highlights uncertainty, applies transparent fallback scoring logic, and routes higher-risk or lower-confidence cases to expert review.

## Problem Addressed

Biosafety teams often need to evaluate incomplete or rapidly changing information: unknown samples, possible exposure incidents, uncertain containment requirements, changing policy guidance, and global pathogen alerts. These decisions require multiple steps that are easy to fragment across documents, dashboards, and expert judgment.

This project addresses that gap by providing:

- A centralized dashboard for monitoring incidents, policy updates, analytics, and lab risk dimensions.
- A guided intake workflow where users can paste a narrative instead of filling many individual fields.
- A chain of specialized agents that each handle one stage of biosafety triage.
- A deterministic fallback risk engine so the system remains usable even when the LLM API is unavailable.
- Clear escalation logic for routing cases to either AI-assisted output or expert review.

## Core Features

### 1. Operational Biosecurity Dashboard

The main dashboard provides an AI Unified Dashboard for Biosecurity interface with sidebar navigation and responsive mobile tabs. It includes separate panels for:

- **Overview:** high-level incident and risk monitoring.
- **Risk Assessment:** lab risk dimensions such as pathogen inventory, access control, waste protocol, training status, and equipment calibration.
- **Policy Feed:** curated policy summaries from sources such as WHO, CDC, UNODA, and NTI Bio.
- **Analytics:** trend and category-level visualizations.
- **Guided Workflow:** a route into the multi-agent biosafety triage interface.

The dashboard uses mock but realistic biosafety data, including global incidents, policy updates, country-level risk profiles, and contextual recommendations. This makes the prototype useful for demonstrating the workflow and user experience without depending on live external feeds.

### 2. Guided Narrative Intake

The guided workflow, available at `/guided`, lets users type or paste a free-text biosafety scenario. Example scenarios include an RG3 airborne incident, a minor bench spill, and an unknown environmental sample.

Before the workflow runs, an inlet validation layer checks that the input is relevant and sufficiently detailed. It blocks greeting-only or unrelated prompts, requires biosafety context, trims noisy lines, and limits the text passed to downstream agents.

The interface then auto-infers questionnaire fields from the narrative, including:

- Agent or material name
- Agent type
- Sample source
- Transmission concern
- Human health severity
- Prophylaxis or treatment availability
- Procedures such as aerosol generation, culture, animal work, sharps, or genetic modification
- Current containment level
- Lab biosafety level
- Uncertainty level
- Notes and incident summary

### 3. Multi-Agent Biosafety Workflow

The project implements a five-agent workflow:

1. **Intake Agent**  
   Extracts structured case facts and generates follow-up questions for missing or ambiguous information.

2. **Scoring Agent**  
   Produces a numerical score, Low/Medium/High category, confidence value, and rationale list.

3. **Incident Agent**  
   Classifies the incident as Minor or Major, determines whether expert input is required, and explains the reasoning.

4. **Risk Group Agent**  
   Maps the scoring result to a provisional RG1-RG4 risk group and provides a short guide to all groups.

5. **Notification Agent**  
   Assigns notification priority from Routine to Immediate and returns contextual recommendations or relevant alerts.

The workflow runs sequentially so each stage can build on previous outputs. The final route is determined by confidence and risk: confident, non-high-risk cases can proceed to **Output AI**, while high-risk, RG3/RG4, or uncertain cases are sent to **Expert Review**.

## System Architecture

The project is built with:

- **Next.js 16** using the App Router
- **React 19** for the client interface
- **TypeScript** for shared data models and safer workflow contracts
- **Tailwind CSS 4** and custom global styles for the dashboard UI
- **OpenAI SDK** configured against NVIDIA's OpenAI-compatible API endpoint
- **Next.js API routes** for individual agents and the full workflow

Important files include:

- `src/app/page.tsx` — main dashboard entry point.
- `src/app/guided/page.tsx` — guided workflow page.
- `src/components/dashboard/` — modular dashboard panels, data, and types.
- `src/components/guided-dashboard.tsx` — guided narrative workflow UI.
- `src/lib/types.ts` — shared TypeScript definitions for questionnaire inputs and agent outputs.
- `src/lib/risk-engine.ts` — deterministic fallback scoring, incident, risk group, notification, and follow-up logic.
- `src/lib/workflow.ts` — orchestrates the complete multi-agent workflow.
- `src/lib/agents/` — individual intake, scoring, incident, risk-group, and notification agents.
- `src/lib/nvidia-llm.ts` — NVIDIA LLM client wrapper with JSON extraction and safe fallback behavior.
- `src/lib/inlet-outlet.ts` — input validation and compact model payload helpers.
- `src/app/api/agents/*/route.ts` — API endpoints for individual agent calls.
- `src/app/api/workflow/run/route.ts` — API endpoint for running the full workflow.

## Agent and Fallback Design

Each agent first defines a deterministic fallback result from `risk-engine.ts`. It then attempts to request structured JSON from the NVIDIA-hosted language model through `requestNvidiaJson`. If no API key is present, the request fails, the response is malformed, or required fields are missing, the application returns the fallback result.

This design has several benefits:

- The demo remains functional without external API access.
- Agent outputs keep a stable schema.
- Invalid model responses do not crash the workflow.
- The system can transparently compare model-assisted reasoning with rule-based logic.

The LLM wrapper reads configuration from environment variables such as `NVIDIA_API_KEY`, `NVIDIA_MODEL`, `NVIDIA_TIMEOUT_MS`, `NVIDIA_MAX_RETRIES`, and optional thinking/reasoning settings. By default, it targets NVIDIA's OpenAI-compatible endpoint at `https://integrate.api.nvidia.com/v1`.

To prevent accidental overuse, the AI client includes an in-memory rate limiter. By default it allows a maximum of 10 NVIDIA LLM requests per minute, configurable with `AI_RATE_LIMIT_PER_MINUTE`. When the limit is reached, the request is skipped and the deterministic fallback result is used instead.

## Risk Logic

The fallback scoring engine considers multiple biosafety risk factors:

- Pathogen type, with viral and non-bacterial classes adding complexity.
- Unknown or environmental sample sources.
- Airborne or vector transmission concerns.
- Severity from minimal to life-threatening.
- Treatment or prophylaxis availability.
- Scale of work.
- Higher-risk procedures such as aerosol generation, culture, animal work, sharps, and genetic modification.
- Current containment level from BSL-1 to BSL-4.
- Information uncertainty and missing supporting notes.

Scores are mapped to Low, Medium, or High categories. Incident classification escalates when multiple major triggers are present, such as high score, exposure language, spill language, and airborne transmission. Risk group mapping is provisional and score-based, while notification priority escalates from Routine to Immediate based on score and risk group.

## User Experience

The interface emphasizes clarity and operational usability:

- A dark, high-contrast command-center visual style.
- Responsive sidebar and mobile tabs.
- Agent progress indicators that show which stage is idle, running, done, or errored.
- Auto-inferred questionnaire summaries after narrative intake.
- Follow-up question cards for uncertainty reduction.
- Compact result panels for score, incident category, risk group, notification priority, and final route.
- Example templates to quickly demonstrate different risk levels.

The project intentionally avoids forcing users through long forms at the start. Instead, it accepts natural language first, extracts structure, and then presents the reasoning pathway.

## Safety and Limitations

AI Unified Dashboard for Biosecurity is a prototype decision-support tool. It should not be treated as an authoritative biosafety classification system or a substitute for institutional biosafety committees, national regulations, or trained experts.

Current limitations include:

- Incident, country, policy, and analytics data are mock/demo data.
- Risk group mapping is provisional and based on simplified score thresholds.
- The LLM output depends on API availability and prompt adherence.
- The application does not yet include authentication, persistent storage, audit logs, or live policy feed integrations.
- Expert review workflows are represented as routing decisions rather than a full case-management system.

These limitations are acceptable for a hackathon prototype because the main contribution is the architecture and interaction model for multi-agent biosafety triage.

## Future Improvements

Potential next steps include:

- Connecting live feeds from trusted public health and biosecurity sources.
- Adding user accounts, roles, and audit logs for biosafety governance.
- Persisting assessments in a database.
- Adding exportable reports for incident review boards.
- Improving risk group logic with curated pathogen databases.
- Adding stronger validation around LLM-generated outputs.
- Creating a human-in-the-loop expert review queue.
- Adding tests for the risk engine and agent API routes.

## Conclusion

AI Unified Dashboard for Biosecurity demonstrates how a multi-agent workflow can support biosafety triage in a practical dashboard environment. The project combines a polished monitoring interface, narrative-based intake, structured agent outputs, deterministic fallback logic, and clear escalation routing. By keeping high-risk or uncertain cases directed toward expert review, the system presents AI as an assistant for organizing and prioritizing biosafety information rather than as a final authority.

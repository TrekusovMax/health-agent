# Next.js Health Agent Implementation Plan

> **For agentic workers:** The user explicitly requested no tests and no TDD. Implement the tasks in order and use only static/build verification.

**Goal:** Turn the existing CLI wellness agent into a minimal Next.js App Router application without changing agent prompts or orchestration behavior.

**Architecture:** `healthCoach.ts` and `safetyReviewer.ts` export configured agents; `runHealthAgent(task)` owns the existing validation and up-to-four-pass loop, loading context from `data/` and writing approved output. A Node App Router endpoint calls the harness, and a client page submits one task and renders status/result. `index.ts` remains a CLI wrapper.

**Tech Stack:** Next.js App Router, React, TypeScript, `@openai/agents`, Zod, dotenv.

**Spec:** [2026-11-25-local-wellness-agent-design.md](../specs/2026-11-25-local-wellness-agent-design.md), superseded by the user-confirmed request in the task.

## Global Constraints
- Preserve the V0 coach/reviewer prompts and loop behavior.
- API request `{ task }`; response `{ plan, review: { verdict, score, issues }, rounds }`.
- Do not add streaming, chat, message history, authorization, database, persistent request state, agent capabilities, or tests.
- `needs_human_professional` must hide the plan and display the exact requested warning.
- Keep files within the requested structure, README, and existing required config files.

## Review Focus
- Missing/blank task returns a useful client error and does not call the model.
- Missing DeepSeek key and missing data files surface useful API errors.
- Reviewer invalid JSON receives one format-repair attempt; invalid second answer fails.
- `revise` loops with reviewer issues for at most three revisions; professional escalation hides plan; approval saves `data/output.md`.
- UI handles non-success API responses and prevents duplicate submissions while running.

---

### Task 1: Extract agents and harness

**Files:** Create `src/agents/healthCoach.ts`, `src/agents/safetyReviewer.ts`, `src/harness/runHealthAgent.ts`; move `profile.md`, `log.md`, `output.md` into `data/`; modify `index.ts`.

- [ ] Move the exact prompt literals and Agent setup to separate agent modules without changing SDK configuration.
- [ ] Export `runHealthAgent(task: string): Promise<{ plan: string | null; review: { verdict: 'approve' | 'revise' | 'needs_human_professional'; score: number; issues: string[] }; rounds: number }>`; preserve parsing, validation retry, feedback, loop bounds, logging, and output write behavior.
- [ ] Resolve context/output paths from the repository root, not the process current directory.
- [ ] Move the existing markdown files intact into `data/`; make CLI wrapper load dotenv and print the harness result/errors.
- [ ] Static compare prompts and loop statements against original `index.ts`.

### Task 2: Add App Router UI and API

**Files:** Create `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `app/api/agent/run/route.ts`.

- [ ] Implement Node-runtime POST route, validate `{task}`, call `runHealthAgent`, return the agreed response and useful JSON errors.
- [ ] Build a single-task client form with idle/running/result states and the exact running copy `Агент работает…`.
- [ ] Result view renders verdict, score, issues and rounds; render plan only when verdict permits, show `Этот запрос требует консультации специалиста` on escalation.
- [ ] Add simple responsive styling and document run/configuration/CLI wrapper choice in README.

### Task 3: Configure and verify app

**Files:** Modify `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore`.

- [ ] Add Next dev/build/start scripts and dependencies; configure TypeScript for App Router and existing NodeNext agent modules.
- [ ] Preserve `.env` and `node_modules` ignores and ensure Next build artifacts are ignored.
- [ ] Run dependency installation if needed and `npm run build`; inspect resulting diagnostics and correct integration/configuration issues. Do not create or run tests.

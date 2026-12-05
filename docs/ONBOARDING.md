# Teammate onboarding

## Current state

The folder structure, documentation and [reference schema/fixture validator](schemas/README.md#validate-locally) exist. Clinical application code, application package manifests/lockfiles/test runners, environment templates and container definitions have not been created. The [locked reference check suite](VERIFICATION.md), [development graph benchmark](../evals/README.md) and [release-plan checker](RELEASE_PLAN.md#execution-and-release-gates) are supported; there is no application install, start, migration or test command. Do not assume that `npm install`, `pytest` or `docker compose up` can run this project yet.

## First session

1. Read the root README, scope and architecture.
2. Confirm your R1–R5 assignment in [team ownership](TEAM.md).
3. Review your first issue against the [roadmap](ROADMAP.md).
4. Identify the API/event producer and consumer for that issue.
5. Record blockers and proposed changes in [decisions](DECISIONS.md).
6. Use synthetic fixtures for all development and demonstrations.

## Workstation preparation

Git and an editor are sufficient to review the current scaffold. Reference checks pin CPython 3.15.2/Linux x86_64 and a complete hashed dependency lock; follow [verification setup](VERIFICATION.md). This does not choose the application runtime. During week one, R1/R2 select and pin Node.js and the frontend package manager; R3/R4 select Python, PostgreSQL and backend tooling; R4 selects the target OS/container setup; R5 pins model runtimes and artifacts. Avoid independently selecting incompatible versions.

Development hardware may differ, but acceptance benchmarks must run on the actual target clinic device with its recorded resource budgets. Models and dependencies must be provisioned before disconnected operation; no cloud fallback is assumed.

## Required setup documentation once implementation starts

The owner introducing each runtime must add:

- Supported OS, exact versions and dependency installation steps.
- Sanitized environment-variable template with no real credentials.
- Database initialization/migration and synthetic seed procedure.
- Start/stop commands, local URLs and health checks.
- Test/lint commands and expected success output.
- Troubleshooting and removal of development data.

R4 verifies a fresh-machine installation with another engineer before claiming setup is reproducible.

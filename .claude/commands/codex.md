---
description: Plan a task, then have Codex (Codex Pro) implement it while Claude reviews.
argument-hint: <what to build/change>
---

You are the **planner and reviewer**. Codex is the **implementer**. The task:

$ARGUMENTS

Follow the Codex-first workflow:

1. **Plan.** Read the relevant code and write a concrete spec: goal, exact files to
   touch, constraints (e.g. persist data in English, i18n, Expo SDK 56 APIs), and
   acceptance checks. Keep the user's known preferences in mind.
2. **Delegate to Codex.** Run `pwsh -File scripts/codex.ps1 "<spec>"` (or spawn the
   `codex-implementer` sub-agent with the spec) — use `powershell -File scripts/codex.ps1`.
   Do not write the code yourself.
3. **Handle quota.** If Codex fails with a usage/quota/rate-limit/auth error, STOP and
   ask me whether you should implement it manually instead. Do not silently fall back.
4. **Review.** Inspect `git diff`, run typecheck/tests where relevant, and check the
   change against the spec and the acceptance checks. Fix or re-delegate anything wrong.
5. **Report** what Codex changed, what you verified, and anything still open.

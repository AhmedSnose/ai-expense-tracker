# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

# Codex-first implementation workflow

Codex (the user's Codex Pro account, `codex` CLI) is the **implementer**. Claude is the
**planner and reviewer**. This is the default for any request that changes code.

1. **Plan first.** Read the relevant code and write a concrete spec (goal, exact files,
   constraints, acceptance checks). Do not hand vague instructions to Codex.
2. **Delegate to Codex, don't implement manually.** Run
   `powershell -File scripts/codex.ps1 "<spec>"` from the repo root, or spawn the
   `codex-implementer` sub-agent with the spec. The wrapper runs `codex exec`
   non-interactively in a `workspace-write` sandbox and saves Codex's final message to
   `.codex/last-message.txt`.
3. **On quota/limit failure, ASK — never silently fall back.** If Codex exits non-zero
   with a usage-limit / quota / rate-limit / 429 / auth error, STOP and ask the user
   whether Claude should implement it manually instead.
4. **Always review after implementing.** Inspect `git diff`, run the relevant
   typecheck/tests, and check the change against the spec. Fix small issues directly or
   re-delegate larger ones to Codex, then report what changed and what was verified.

Exceptions where Claude may act directly without Codex: trivial one-liners, planning,
reviewing, running commands, and reading/searching. When in doubt, prefer Codex.

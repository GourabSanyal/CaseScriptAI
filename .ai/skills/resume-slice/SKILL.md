---
name: resume-slice
description: Resume or pause slice-based work from the docs alone. Use at the start of a fresh chat ("what's next?", "continue the build", "/resume-slice") or when the context window is nearly full ("pause", "save progress", "/resume-slice pause").
---

# Resume Slice

The tracker doc is the only memory between chats. Never rely on chat history.

## Sources of truth (read in this order)

1. `CONTEXT.md`: vocabulary. Use its terms exactly.
2. `docs/adr/`: decisions. Don't re-litigate them; flag conflicts.
3. `docs/ARCHITECTURE.md`: HLD/LLD, decision ledger (`B#`), data model, API, state machines.
4. `docs/SLICES.md`: the tracker (and GitHub PRD issue 21 for story wording). Every slice has a section in this shape:

   ```md
   ## Slice N: <name>
   Status: TODO | IN PROGRESS | DONE | BLOCKED
   Branch: feat/sN-<slug>
   Issue: <GitHub issue URL>
   Depends on: Slice X, Slice Y
   | Sub | Description | Status | Tests | Impl |
   ### Handoff
   - Last done: ...
   - Next step: ...
   - Gotchas: ...
   ```

5. The slice's GitHub issue, if one is linked (`gh issue view <n> --comments`).
6. `PROJECT_RULES.md` and `AGENTS.md`: TDD steps, layers, commands.

## Mode: resume (default)

1. Run `git status` and `git branch --show-current`. If the tree is dirty, stop and report what's uncommitted before doing anything.
2. Pick the slice:
   - Exactly one slice `IN PROGRESS` → that one.
   - None → the first `TODO` slice whose every `Depends on` slice is `DONE`.
   - More than one `IN PROGRESS`, or nothing pickable → stop and ask the user.
3. Get on its branch: `git switch feat/sN-<slug>`, or create it from `dev` if it doesn't exist. Each slice has a different branch; all its sub-slices land there.
4. Verify reality matches the tracker: `git log --oneline dev..HEAD`, then run the slice's tests. If the docs claim `DONE` for a sub-slice whose tests fail, set it back to `IN PROGRESS` and say so.
5. Report to the user in five lines before coding: slice, branch, sub-slices done, sub-slices left, the next step (taken from the slice's Handoff).
6. Work the next sub-slice with TDD per `PROJECT_RULES.md`: mark it `IN PROGRESS` with a test plan first, `DONE` with test and impl links only when tests are green. Commit after each green sub-slice.
7. When every sub-slice is `DONE`, in order: mark the slice `DONE` in `docs/SLICES.md`, open a PR from the slice branch into `dev`, then update the collapsed **Build progress** table on GitHub PRD issue 21 so that slice is `Done` with the PR link. Do not comment slice progress on the PRD. After the PR is open, `docs/SLICES.md` and that PRD row must match before the next slice starts.

## Mode: pause (context nearly full, or user says stop)

1. Finish or revert the current red/green step so tests are green, or note exactly which test is red.
2. Update the slice's Handoff: last thing done, the precise next step (file area + behaviour, not "continue"), and any gotcha a fresh agent would trip on.
3. Update sub-slice statuses in the table.
4. Commit tracker + code on the slice branch: `chore(sN): handoff`.
5. Tell the user: "Paused. Start a new chat and say `/resume-slice`."

## Rules

- Tracker updated before code changes and after every green sub-slice, never batched at the end.
- Never start a second slice while one is `IN PROGRESS`.
- Never work on `main`, `dev`, or a branch belonging to another slice.

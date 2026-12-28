# PR description (basic)

This is a trimmed version of the `global:write-pr-description` skill.

The diff already shows *what* changed. The body exists to tell the reviewer three things, in this order:

1. **Why does this change exist?** The problem before this PR.
2. **What is at risk?** What it could break, and what it explicitly doesn't touch.
3. **How do I verify it?**

## Rules

- **Get the why from the issue and its parent spec.** Never invent a reason. If the only why is "the issue asked for it", link the issue and stop.
- **Keep the "what" minimal.** At most one sentence on the shape of the change. Don't list files, functions, or symbols, and don't narrate how the code works.
- **Add a Risk surface section only when there are 2 or more real consequences.** A real consequence completes "watch out that..." or "this does NOT affect...". It is not a mechanism you chose.
- **Leave out things that go stale.** No test counts, line counts, or lists that change with the code.
- **Write the test plan so someone can repeat it.**
  - Static checks go on one line each.
  - Behavior checks give the steps and an `Expected:` result.
  - Only tick a box for a check that was actually run.
  - Things automated tests can't cover (visual layout, drag physics, PWA/offline) go in as unchecked manual steps.
- **Voice:**
  - Start with a verb: "Adds…", "Fixes…".
  - Use the imperative or "we".
  - No em-dashes. No "This PR introduces…". No exclamation points, no hedging, and no "let me know if…".
- **Formatting:** don't hard-wrap prose. Write one line per paragraph or bullet.
- **Links:** link every issue and PR (`#n`). Never leave a bare ID.
- **Screenshots:** show them only when step 6 captured them. They don't replace the manual checks, which stay unchecked.
- **Stacked PRs:** start the body with `Stacked on #<parent PR>.` on its own line, before `Closes #<id>`.

## Template

```markdown
Closes #<id>

## Why

<1–2 sentences: the problem before this change, from the issue/spec.>

<Optional: one sentence on the shape of the fix.>

## Risk surface   <!-- only with 2+ real consequences -->

- **<consequence>.** <one sentence>
- **<what this does NOT affect>.** <one sentence>

## Screenshots   <!-- only when step 6 captured them; one table per scene -->

<scene, e.g. "Task with Overdue badge, desktop">

| Before | After |
| --- | --- |
| ![Before: <scene>](<before url>) | ![After: <scene>](<after url>) |

## Test plan

- [x] `pnpm typecheck`
- [x] `pnpm test`
- [x] `pnpm lint:ci`
- [x] `pnpm build`

### Manual checks

- [ ] **<what to check>:** <steps>
  - Expected: <durable pass/fail rule>

<attribution footer from the session's instructions>
```

Use the repo's real script names if they differ from these.

## Self-review before opening the PR

Run these checks and fix anything that fails. Then report one line per check (`pass`, `fixed: …` or `n/a`) to the user, not in the PR body:

- **Why first:** does the first paragraph say why, not list what changed?
- **Drift:** are there any file, symbol or test names that will go stale? Generalize them or cut them.
- **Honest checkboxes:** is every ticked box a check that actually ran?
- **Screenshots:** does every image URL return 200, does each pair show the change, and are the images free of personal data? `n/a` when step 6 skipped.
- **Author test:** would a reviewer with one minute read it to the end? Cut anything they would skip.

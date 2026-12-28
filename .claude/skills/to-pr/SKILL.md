---
name: to-pr
description: "Take a GitHub issue to a pull request: create a branch named after the issue, implement it by following the implement skill (test-first, committed and reviewed), run the same checks as CI, push and open the PR. Use when the user types /to-pr <issue number>."
disable-model-invocation: true
---

Take one GitHub issue from this repo's tracker (see `docs/agents/issue-tracker.md`) to a pull request. The argument is the issue number, with or without `#`, optionally followed by a PR or branch to stack on (for example, `/to-pr 12 on #8`). If the issue number is missing or ambiguous, ask.

This skill owns what is specific to this repo: naming, the base branch, the checks and the PR. The implementation follows Matt Pocock's `implement` skill.

Never merge the PR. Merging is always the user's call.

## 1. Preflight

The working tree must be clean: `git status --porcelain` may only list untracked (`??`) files. If it lists anything else, stop and ask the user what to do with the changes. Don't stash or discard them yourself.

If `node_modules` is missing, as it is in a fresh worktree, run `pnpm install --frozen-lockfile` before going on.

## 2. Read the issue

- `gh issue view <id> --json number,title,body,labels,state`. Stop if it's closed.
- If the body names a parent (for example, `Spec: ... (#1)`), read the parent too. It holds the spec, the glossary and the testing seams.
- Check for open blockers: `gh api repos/{owner}/{repo}/issues/<id> --jq .issue_dependencies_summary.blocked_by`. If the result is above 0, find out whether each blocker's work already sits in an open PR:
  - If it does, ask the user whether to stack on that PR. If they agree, that PR's branch becomes the base in step 3.
  - Otherwise, stop and tell the user which issues block this one.
- Tell the user the issue's title before starting.

## 3. Pick the base branch

- `main` by default.
- The branch of an open, unmerged PR when the user names one (in the argument or in step 2), or when the work can't build without it (for example, the code it extends exists only in that PR). Then this is a **stacked PR**. If you inferred the stack rather than being told, say so to the user before branching.

Update it with `git fetch origin`. Don't switch to the base locally: this repo is worked from several git worktrees at once, and git won't check out a branch that another worktree already holds. Step 4 branches straight from `origin/<base>`, so the remote base is the only base that matters. Before branching, make sure `origin/<base>` exists, which means the parent PR's branch has been pushed if this is a stacked PR.

## 4. Name things

Use these names for the branch, the commits and the PR title:

- **type**: `fix` if the issue has the `bug` label, otherwise `feat`.
- **title**: the issue title without a leading ticket prefix like `01: `.
- **slug**: the title in lowercase ASCII kebab-case, with punctuation removed and cut to about 50 characters at a word boundary.
- **branch**: `<type>/<id>-<slug>`, for example `feat/2-foundation-persisted-inbox-header-theme-and-pwa`. Git refuses `:` and spaces in branch names, so the `type(#id): title` format is only for commits and the PR title.
- **commit and PR title**: `<type>(#<id>): <title>`, for example `feat(#2): Foundation: persisted Inbox, header, theme and PWA`.

If the branch already exists locally or on `origin`, stop and ask.

`git switch --no-track -c <branch> origin/<base>`. This works the same in the main checkout and in a worktree. `--no-track` keeps the branch from tracking the base; step 7's `git push -u` points it at its own remote branch.

## 5. Implement

Read `.claude/skills/implement/SKILL.md` and follow it. It is user-invocable only, so the Skill tool can't load it: follow its steps yourself. The ticket is already fetched and announced, so skip that step. Apply these repo conventions where it leaves room:

- **Seams:** when it calls `tdd`, test only at the seams the issue and its parent spec agreed on.
- **Checks before every commit:** run the same checks CI runs, and commit only when all four pass:

  ```
  pnpm lint:ci && pnpm typecheck && pnpm test && pnpm build
  ```

- **Commit:** stage only the files that belong to the change, never secrets or `.env` files. The subject is `<type>(#<id>): <title>`, followed by a blank line, a short body wrapped at 72 columns that gives the why, and the attribution trailer from the session's instructions.
- **Review:** when it calls `code-review`, the fixed point is the base branch and the spec is the issue plus its parent. Commit real fixes as `refactor(#<id>): address review findings`, after the same checks. If there are no real findings, don't make an extra commit.

## 6. Before/after screenshots

If the change alters what the user sees, follow [screenshots.md](screenshots.md): capture the same scene on the base branch and on this branch with the Playwright MCP, then publish the images to the orphan `screenshots` branch. Otherwise skip, and keep the reason for the report.

## 7. Push and open the PR

- `git push -u origin <branch>`.
- Write the body following [pr-description.md](pr-description.md).
- Run `gh pr create --base <base> --head <branch> --title "<type>(#<id>): <title>" --body-file -`, passing the body through a heredoc. Keep the title and the head literal, not in variables.
- Add each of the issue's labels with `--label`, except triage-state labels such as `ready-for-agent` and `spec`, which describe the issue rather than the PR.
- Open the PR ready for review, not as a draft.

A local hook may guard this step: it denies merges and PR creates whose title or branch break the naming above. If it denies a create, fix the name. Don't route around it.

## 8. Report

Give the user:

- the PR URL
- the branch name and the base branch
- the commits
- whether the review found anything
- the screenshot URLs, or why screenshots were skipped
- the self-review gate list from `pr-description.md`
- for a stacked PR, the merge order (parent first). If this PR is merged into the parent's branch instead of reaching `main` through a retarget, `Closes #<id>` won't fire, so the issue has to be closed by hand.

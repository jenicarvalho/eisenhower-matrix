---
name: to-pr
description: "Take a GitHub issue to a pull request: create a branch named after the issue, hand the implementation to the implement skill (test-first, committed and reviewed), run the same checks as CI, push and open the PR. Use when the user types /to-pr <issue number>."
disable-model-invocation: true
---

Take one GitHub issue from this repo's tracker (see `docs/agents/issue-tracker.md`) to a pull request. The argument is the issue number, with or without `#`, optionally followed by a base branch or PR to stack on (for example, `/to-pr 12 on #8`). If the issue number is missing or ambiguous, ask.

This skill owns what is specific to this repo: naming, the base branch, the final checks and the PR. The implementation itself is delegated to the `implement` skill.

Never merge the PR. Merging is always the user's call.

## 1. Preflight

- The working tree must be clean (`git status --porcelain` shows nothing but untracked local files). If it isn't, stop and ask the user what to do with the changes. Don't stash or discard them yourself.
- Pick the **base branch**:
  - `main` by default.
  - The branch of an open, unmerged PR when the user names one, or when the work can't build without it (for example, the code it extends exists only in that PR). Then this is a **stacked PR**. If you inferred the stack rather than being told, say so to the user before branching.
- Update the base: `git fetch origin`, `git switch <base>`, `git pull --ff-only`.

## 2. Read the issue

- `gh issue view <id> --json number,title,body,labels,state`. Stop if it's closed.
- If the body names a parent (for example, `Spec: ... (#1)`), read the parent too. It holds the spec, the glossary and the testing seams.
- Check for open blockers: `gh api repos/{owner}/{repo}/issues/<id> --jq .issue_dependencies_summary.blocked_by`. If the result is above 0, stop and tell the user which issues block this one. If a blocker's work sits in an open PR, offer to stack on it instead.
- Tell the user the issue's title before starting.

## 3. Name things

Use these names for the branch, the commits and the PR title:

- **type**: `fix` if the issue has the `bug` label, otherwise `feat`.
- **title**: the issue title without a leading ticket prefix like `01: `.
- **slug**: the title in lowercase ASCII kebab-case, with punctuation removed and cut to about 50 characters at a word boundary.
- **branch**: `<type>/<id>-<slug>`, for example `feat/2-foundation-persisted-inbox-header-theme-and-pwa`. Git refuses `:` and spaces in branch names, so the `type(#id): title` format is only for commits and the PR title.
- **commit and PR title**: `<type>(#<id>): <title>`, for example `feat(#2): Foundation: persisted Inbox, header, theme and PWA`.

If the branch already exists locally or on `origin`, stop and ask.

`git switch -c <branch>` from the base.

## 4. Implement

Call the Skill tool with "implement". In the args, pass the issue number and these repo conventions:

- **Seams:** test only at the seams the issue and its parent spec agreed on.
- **Commit:** stage only the files that belong to the change, never secrets or `.env` files. The subject is `<type>(#<id>): <title>`, followed by a blank line, a short body wrapped at 72 columns that gives the why, and the attribution trailer from the session's instructions.
- **Review:** the review's fixed point is the base branch, and the spec is the issue plus its parent. Commit real fixes as `refactor(#<id>): address review findings`. If there are no real findings, don't make an extra commit.

`implement` runs `tdd`, commits, and runs `code-review`. When it returns, check that the commits follow the conventions above. If they don't, fix the messages before pushing.

## 5. Run the CI checks

Run the same checks CI runs, in this order, and stop at the first failure:

```
pnpm lint:ci && pnpm typecheck && pnpm test && pnpm build
```

If one fails, fix it and commit the fix with a `<type>(#<id>): ...` subject that says what was fixed. Rerun all four until they pass.

## 6. Push and open the PR

- `git push -u origin <branch>`.
- Write the body following [pr-description.md](pr-description.md).
- Run `gh pr create --base <base> --head <branch> --title "<type>(#<id>): <title>" --body-file -`, passing the body through a heredoc. Keep the title and the head literal, not in variables.
- Add each of the issue's labels with `--label`, except the triage labels (`ready-for-agent`, `spec`), which describe the issue rather than the PR.
- Open the PR ready for review, not as a draft.

A local hook may guard this step: it denies merges and PR creates whose title or branch break the naming above. If it denies a create, fix the name. Don't route around it.

## 7. Report

Give the user:

- the PR URL
- the base branch, and for a stacked PR, the order to merge in
- the branch name
- the commits
- whether the review found anything
- the self-review gate list from `pr-description.md`

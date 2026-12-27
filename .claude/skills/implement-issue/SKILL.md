---
name: implement-issue
description: "Implement a GitHub issue end to end: create a branch named after the issue, build it test-first, commit as `feat(#id): title`, review, push the branch and open a pull request. Use when the user types /implement-issue <issue number>."
disable-model-invocation: true
---

Implement one GitHub issue from this repo's tracker (see `docs/agents/issue-tracker.md`) and deliver it as a pull request. The argument is the issue number, with or without `#`. If it's missing or ambiguous, ask.

Never merge the PR. Merging is always the user's call.

## 1. Preflight

- The working tree must be clean (`git status --porcelain` is empty). If it isn't, stop and ask the user what to do with the changes. Don't stash or discard them yourself.
- Update `main`: `git fetch origin`, `git switch main`, `git pull --ff-only`.

## 2. Read the issue

- `gh issue view <id> --json number,title,body,labels,state`. Stop if it's closed.
- If the body names a parent (for example, `Spec: ... (#1)`), read the parent too. It holds the spec, the glossary and the testing seams.
- Check for open blockers: `gh api repos/{owner}/{repo}/issues/<id> --jq .issue_dependencies_summary.blocked_by`. If the result is above 0, stop and tell the user which issues block this one.
- Tell the user the issue's title before starting.

## 3. Name things

Use these names for the branch, the commit and the PR title:

- **type**: `fix` if the issue has the `bug` label, otherwise `feat`.
- **title**: the issue title without a leading ticket prefix like `01: `.
- **slug**: the title in lowercase ASCII kebab-case, with punctuation removed and cut to about 50 characters at a word boundary.
- **branch**: `<type>/<id>-<slug>`, for example `feat/2-foundation-persisted-inbox-header-theme-and-pwa`. Git refuses `:` and spaces in branch names, so the `type(#id): title` format is only for commits and the PR title.
- **commit and PR title**: `<type>(#<id>): <title>`, for example `feat(#2): Foundation: persisted Inbox, header, theme and PWA`.

If the branch already exists locally or on `origin`, stop and ask.

`git switch -c <branch>`.

## 4. Implement

- Before you change behavior, call the Skill tool with "tdd". Test only at the seams the spec agreed on.
- Run the typecheck and the single test files often. At the end, run the full suite, the lint/format check and the build. Everything must pass before you commit.

## 5. Commit

- Stage only the files that belong to the change. Never stage secrets or `.env` files.
- Commit message:
  - **Subject line:** `<type>(#<id>): <title>`.
  - **Body:** after a blank line, a short body (wrapped at 72 columns) with the why.
  - **Trailer:** the attribution trailer the session's instructions give.

## 6. Review

- Call the Skill tool with "code-review", using `main` as the fixed point. The spec is the issue plus its parent.
- Fix the real findings and rerun the checks. Commit the fixes as `refactor(#<id>): address review findings`. If there are no real findings, don't make an extra commit.

## 7. Push and open the PR

- `git push -u origin <branch>`.
- Write the body following [pr-description.md](pr-description.md).
- Run `gh pr create --base main --head <branch> --title "<type>(#<id>): <title>" --body-file -`, passing the body through a heredoc. Add each of the issue's labels with `--label`. Open the PR ready for review, not as a draft.

## 8. Report

Give the user:
- the PR URL
- the branch name
- the commits
- whether the review found anything
- the self-review gate list from `pr-description.md`

# Eisenhower Matrix

**Focus on what matters.**

A local-first web app for sorting tasks with the [Eisenhower Matrix](https://en.wikipedia.org/wiki/Time_management#Eisenhower_method). You decide what is urgent and what is important, and the matrix tells you whether to do the task, schedule it, delegate it or drop it.

It runs in the browser, works offline and can be installed as a PWA. There is no account and no server: your Tasks never leave your device.

Every slice of the [product spec](https://github.com/jenicarvalho/eisenhower-matrix/issues/1) has shipped. See [Project status](#project-status) for the details.

It is also a portfolio piece for AI-assisted development: every feature and fix went from a GitHub issue to a merged pull request through a Claude Code workflow. See [How it was built with AI](#how-it-was-built-with-ai).

**Live app:** https://jenicarvalho.github.io/eisenhower-matrix/

## Screenshots

Screenshots live in [`docs/screenshots/`](docs/screenshots/).

| Light                                                                                                      | Dark                                                                                                     |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![Inbox and the four Quadrants, with the first-run drag hint under the Inbox](docs/screenshots/matrix.png) | ![The Matrix in dark mode, with an Overdue badge in red and a completed Task](docs/screenshots/dark.png) |

| Creation dialog with the Classification preview                                                                          | Archive                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| ![New task dialog answering Urgent: No and Important: Yes, which goes to Schedule](docs/screenshots/creation-dialog.png) | ![The Archive panel listing archived Tasks with Restore and Delete buttons](docs/screenshots/archive.png) |

| Moving a Task with the keyboard                                                                                        | Storage notice and Install action                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| ![A Task picked up in Do, with the status strip showing its position and the keys](docs/screenshots/keyboard-move.png) | ![Footer reading "Saved only in this browser · Works offline." above an Install app button](docs/screenshots/install.png) |

| Italian                                                | Mobile                                                                              |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| ![The Matrix in Italian](docs/screenshots/italian.png) | <img src="docs/screenshots/mobile.png" alt="The stacked mobile layout" width="280"> |

## How it works

The screen has an **Inbox** for Tasks you have not classified yet, next to a 2×2 **Matrix** of four **Quadrants**:

|                   | Urgent                    | Not urgent                          |
| ----------------- | ------------------------- | ----------------------------------- |
| **Important**     | **Do**: act on it now     | **Schedule**: plan a date for it    |
| **Not important** | **Delegate**: hand it off | **Eliminate**: consider dropping it |

1. **Capture.** Type a title in the Inbox and press Enter. A small dialog lets you add a description and a due date.
2. **Classify.** In the same dialog, answer **Urgent?** and **Important?** (Yes / No / Skip). A live preview shows where the Task will land ("Goes to Schedule"). With both answered, the Task goes straight to its Quadrant. If you skip either one, it waits in the Inbox.
3. **Organize.** Drag Tasks between the Inbox and the Quadrants, or reorder them within a list (except Schedule, which keeps its own order). This works with a mouse, on touch screens (press and hold) and from the keyboard (Space to pick up, arrows to move, Space or Enter to drop, Esc to cancel). With the keyboard, Left and Right move the Task to the list in that direction on screen, and a status strip shows where it will land.
4. **Finish.** Tick a Task to complete it. Completed Tasks are struck through and sink to the bottom of their list. Archive them with **Clear completed**, then restore or permanently delete them from the **Archive** panel.

Each Quadrant has its own behavior:

- **Do** is a plain list.
- **Schedule** asks for a date, so every scheduled Task has one, and lists its Tasks by that date: the nearest first, the most distant last.
- **Delegate** asks who the Task was handed to and shows it on the card.
- **Eliminate** has an **Archive all** button.

A Task is **Overdue** when its due date is before today and it is not completed. Its due-date badge turns red, but it is never moved automatically: Classification stays in your hands.

Click a Task to edit its title, description, due date and "Delegated to". Delete a single Task from its card menu, after a confirmation.

New users get a few hints along the way: a ↵ key cap in the quick-add field while it has text, and a drag hint under the Inbox that goes away after the first move. The **How to use** dialog (the help button in the header, or the `?` key) explains the mouse, touch and keyboard controls.

The app speaks English, Brazilian Portuguese and Italian. On the first visit it follows the browser language, and the selector in the header switches it at any time. It also works offline, saves every change in the browser, and has Light, Dark and System themes. A line at the bottom of the page reminds you that your Tasks are saved only in this browser, an **Install app** button appears when the browser can install it as a PWA, and a small link points to this repository on GitHub.

## How it was built with AI

The app was built with [Claude Code](https://claude.com/claude-code) and a small set of agent skills that take an idea from a conversation to a reviewed pull request. The agent writes the code. I make the decisions, review every pull request and do every merge.

```mermaid
flowchart LR
  grill["grill-me<br/>Stress-test the idea"] --> spec["to-spec<br/>Spec issue"]
  spec --> tickets["to-tickets<br/>Ticket issues with blockers"]
  tickets --> pr
  subgraph pr["to-pr, once per ticket"]
    direction TB
    tdd["tdd<br/>Red, green, refactor"] --> checks["Same checks as CI"]
    checks --> review["code-review<br/>Standards and Spec"]
    review --> shots["Before/after screenshots"]
    shots --> open["Open the pull request"]
  end
  pr --> merge["Human review and merge"]
```

1. **Grill.** `/grill-me` interviews me about the idea in rounds of questions, each with a recommended answer, until no decision is left open.
2. **Spec.** `/to-spec` turns that conversation into a spec issue: the problem, user stories, implementation and testing decisions, and what is out of scope.
3. **Tickets.** `/to-tickets` breaks the spec into vertical slices. Each one is a GitHub issue labeled `ready-for-agent`, linked to the issues that block it. I approve the breakdown before it is published.
4. **Pull request.** `/to-pr <issue>` branches off, implements the ticket test-first, runs the same checks as CI, reviews its own commits, captures before/after screenshots of UI changes and opens a pull request that closes the ticket.

### Skills

The skills live in [`.claude/skills/`](.claude/skills/). Most come from Matt Pocock's [skills](https://github.com/mattpocock/skills), pinned in [`skills-lock.json`](skills-lock.json). `to-pr` was written for this repo.

| Skill                  | What it does                                                                                                | Source                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------ |
| `grill-me`, `grilling` | Interviews you about a plan, mapping its decisions as a tree and asking the open ones in rounds             | Adopted                  |
| `to-spec`              | Turns the conversation into a spec issue                                                                    | Adopted, lightly adapted |
| `to-tickets`           | Splits a spec into vertical-slice tickets with blocking links                                               | Adopted, lightly adapted |
| `implement`            | Implements a ticket test-first, commits and reviews the work                                                | Adopted                  |
| `tdd`                  | Red, green, refactor, testing behavior at the seams the spec agreed on                                      | Adopted                  |
| `code-review`          | Runs two reviewers in parallel: one for the repo's standards, one for fidelity to the spec                  | Adopted, lightly adapted |
| `to-pr`                | Handles what is specific to this repo (naming, base branch, checks, screenshots, the PR) around `implement` | Written for this repo    |

### One feature, end to end

- **Spec:** [Eisenhower Matrix app (#1)](https://github.com/jenicarvalho/eisenhower-matrix/issues/1)
- **Ticket:** [Classification preview in the creation dialog (#29)](https://github.com/jenicarvalho/eisenhower-matrix/issues/29), one slice of the spec with its acceptance criteria
- **Pull request:** [#41](https://github.com/jenicarvalho/eisenhower-matrix/pull/41), with the test-first implementation, a `refactor(#29): address review findings` commit from the automated review, and before/after screenshots

Every ticket followed the same path. Browse the [closed issues](https://github.com/jenicarvalho/eisenhower-matrix/issues?q=is%3Aissue+is%3Aclosed) and the [merged pull requests](https://github.com/jenicarvalho/eisenhower-matrix/pulls?q=is%3Apr+is%3Amerged).

### Human in the loop

- I answer the grilling questions, so every product and technical decision is mine.
- I approve the testing seams and the ticket breakdown before anything is built.
- I review every pull request and do every merge. The agent never merges.

<details>
<summary><strong>Under the hood</strong></summary>

- **Conventions.** Branches are named `<type>/<id>-<slug>`, and commits and PR titles `<type>(#<id>): <title>`. The [PR description](.claude/skills/to-pr/pr-description.md) leads with why, and its test plan only ticks checks that actually ran.
- **Checks.** Before every commit the agent runs lint, typecheck, tests and the build, the same as CI. CI adds a Lighthouse audit, and `main` only changes through pull requests that pass every check.
- **Review.** `code-review` runs the Standards and Spec reviewers as separate subagents with fresh context, against the base branch and the issue. Real findings land as their own `refactor` commit.
- **Screenshots.** For UI changes, the agent drives the app on the base branch and on the PR branch with the Playwright MCP, publishes the images to an orphan `screenshots` branch and embeds them in the PR.
- **Parallel work.** Independent tickets run at the same time, one Claude Code session per git worktree. A ticket blocked by an open PR can be stacked on that PR's branch.
- **Supply chain.** pnpm ignores package versions published less than 3 days ago, and Renovate keeps dependencies current through pull requests.

</details>

<details>
<summary><strong>Lessons learned</strong></summary>

- Flaky tests surface after merge: [#50](https://github.com/jenicarvalho/eisenhower-matrix/issues/50) became a bug ticket and went through the same flow.
- Parallel sessions changed the flow: `to-pr` now branches from the remote base, so worktrees never compete for a branch ([#21](https://github.com/jenicarvalho/eisenhower-matrix/pull/21)).
- A diff can't show a visual change, so UI pull requests now carry before/after screenshots ([#36](https://github.com/jenicarvalho/eisenhower-matrix/pull/36)).
- An agent that installs packages needs a supply-chain guard: a 3-day quarantine on new versions ([#18](https://github.com/jenicarvalho/eisenhower-matrix/issues/18)).
- One pull request flow beats two: a single naming convention, owned by `to-pr` ([#14](https://github.com/jenicarvalho/eisenhower-matrix/issues/14)).

</details>

## Tech stack

| Area            | Technology                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App             | [React 19](https://react.dev) with the [React Compiler](https://react.dev/learn/react-compiler), [TypeScript](https://www.typescriptlang.org) (strict)                                           |
| Build           | [Vite 8](https://vite.dev)                                                                                                                                                                       |
| Styling         | [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on [Radix UI](https://www.radix-ui.com), [Lucide](https://lucide.dev) icons, [Inter](https://rsms.me/inter/) font |
| Data            | [TanStack DB](https://tanstack.com/db) (IndexedDB for tasks, LocalStorage for preferences)                                                                                                       |
| Ordering        | [fractional-indexing](https://github.com/rocicorp/fractional-indexing)                                                                                                                           |
| Drag and drop   | [dnd-kit](https://dndkit.com)                                                                                                                                                                    |
| i18n            | [Paraglide JS 2](https://inlang.com/m/gerre34r/library-inlang-paraglideJs)                                                                                                                       |
| PWA             | [vite-plugin-pwa](https://vite-pwa-org.netlify.app)                                                                                                                                              |
| Lint and format | [Biome](https://biomejs.dev)                                                                                                                                                                     |
| Tests           | [Vitest](https://vitest.dev), [Testing Library](https://testing-library.com), jsdom, [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB)                                               |
| CI/CD           | GitHub Actions, GitHub Pages, [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci), [Renovate](https://docs.renovatebot.com)                                                           |

## Getting started

You need the Node version in [`.node-version`](.node-version) and pnpm, which is enabled through corepack.

```sh
corepack enable
pnpm install
pnpm dev
```

### Scripts

| Command           | What it does                                                 |
| ----------------- | ------------------------------------------------------------ |
| `pnpm dev`        | Starts the development server                                |
| `pnpm build`      | Compiles the messages, type-checks and builds for production |
| `pnpm preview`    | Serves the production build locally                          |
| `pnpm i18n`       | Checks every locale has all keys, then compiles the messages |
| `pnpm typecheck`  | Compiles the messages and runs the TypeScript checker        |
| `pnpm test`       | Runs the tests once                                          |
| `pnpm test:watch` | Runs the tests in watch mode                                 |
| `pnpm lint`       | Checks lint, formatting and import order                     |
| `pnpm lint:ci`    | Runs the same checks in CI mode, without changing any file   |
| `pnpm format`     | Applies Biome's formatting and safe fixes                    |

## Project status

The app is built in vertical slices, each tracked as a GitHub issue under the [product spec (#1)](https://github.com/jenicarvalho/eisenhower-matrix/issues/1).

Every slice is merged and live:

- Foundation: persisted Inbox, header, theme and PWA ([#2](https://github.com/jenicarvalho/eisenhower-matrix/issues/2))
- Creation dialog and Classification into Quadrants ([#3](https://github.com/jenicarvalho/eisenhower-matrix/issues/3))
- Drag and drop between the Inbox and Quadrants, with manual ordering ([#4](https://github.com/jenicarvalho/eisenhower-matrix/issues/4))
- Task details, the Overdue badge, delete, and Quadrant entry rules ([#5](https://github.com/jenicarvalho/eisenhower-matrix/issues/5))
- Completing Tasks and the Archive ([#6](https://github.com/jenicarvalho/eisenhower-matrix/issues/6))
- Brazilian Portuguese (pt-BR) ([#7](https://github.com/jenicarvalho/eisenhower-matrix/issues/7))
- "How to use" help dialog for mouse, touch and keyboard ([#25](https://github.com/jenicarvalho/eisenhower-matrix/issues/25))
- Keyboard move hint on focused Task cards ([#26](https://github.com/jenicarvalho/eisenhower-matrix/issues/26))
- First-run hints in the Inbox ([#27](https://github.com/jenicarvalho/eisenhower-matrix/issues/27))
- Local-only storage notice and Install action ([#28](https://github.com/jenicarvalho/eisenhower-matrix/issues/28))
- Classification preview in the creation dialog ([#29](https://github.com/jenicarvalho/eisenhower-matrix/issues/29))
- Arrow keys follow the on-screen layout when moving a Task ([#24](https://github.com/jenicarvalho/eisenhower-matrix/issues/24))
- Italian (it) ([#33](https://github.com/jenicarvalho/eisenhower-matrix/issues/33))
- GitHub link in the footer ([#52](https://github.com/jenicarvalho/eisenhower-matrix/issues/52))

**Fixed:**

- Closing a dialog returns focus to the Task card instead of losing it ([#37](https://github.com/jenicarvalho/eisenhower-matrix/issues/37))

## Contributing

Changes reach `main` only through pull requests. CI runs lint, typecheck, tests, the build and a Lighthouse audit, and every check must pass before a merge. Each push to `main` deploys to GitHub Pages.

# Eisenhower Matrix

**Focus on what matters.**

A local-first web app for sorting tasks with the [Eisenhower Matrix](https://en.wikipedia.org/wiki/Time_management#Eisenhower_method). You decide what is urgent and what is important, and the matrix tells you whether to do the task, schedule it, delegate it or drop it.

It runs in the browser, works offline and can be installed as a PWA. There is no account and no server: your Tasks never leave your device.

The app is in active development. See [Project status](#project-status) for what works today.

**Live app:** https://jenicarvalho.github.io/eisenhower-matrix/

## Screenshots

Screenshots live in [`docs/screenshots/`](docs/screenshots/).

| Light                                                                                 | Dark                                                                                |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| _Screenshot coming soon_ <!-- ![Matrix in light mode](docs/screenshots/light.png) --> | _Screenshot coming soon_ <!-- ![Matrix in dark mode](docs/screenshots/dark.png) --> |

| Mobile                                                                             | Archive                                                                          |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| _Screenshot coming soon_ <!-- ![Matrix on mobile](docs/screenshots/mobile.png) --> | _Screenshot coming soon_ <!-- ![Archive panel](docs/screenshots/archive.png) --> |

## How it works

This section describes the finished app as the [product spec](https://github.com/jenicarvalho/eisenhower-matrix/issues/1) defines it. Parts of it are still being built.

The screen has an **Inbox** for Tasks you have not classified yet, next to a 2×2 **Matrix** of four **Quadrants**:

|                   | Urgent                    | Not urgent                          |
| ----------------- | ------------------------- | ----------------------------------- |
| **Important**     | **Do**: act on it now     | **Schedule**: plan a date for it    |
| **Not important** | **Delegate**: hand it off | **Eliminate**: consider dropping it |

1. **Capture.** Type a title in the Inbox and press Enter. A small dialog lets you add a description and a due date.
2. **Classify.** In the same dialog, answer **Urgent?** and **Important?** (Yes / No / Skip). With both answered, the Task goes straight to its Quadrant. If you skip either one, it waits in the Inbox.
3. **Organize.** Drag Tasks between the Inbox and the Quadrants, or reorder them within a list. This works with a mouse, on touch screens and from the keyboard.
4. **Finish.** Tick a Task to complete it. Completed Tasks are struck through and sink to the bottom of their list. Archive them with **Clear completed**, then restore or permanently delete them from the **Archive** panel.

Each Quadrant has its own behavior:

- **Do** is a plain list.
- **Schedule** asks for a date, so every scheduled Task has one.
- **Delegate** asks who the Task was handed to and shows it on the card.
- **Eliminate** has an **Archive all** button.

A Task is **Overdue** when its due date is before today and it is not completed. Its due-date badge turns red, but it is never moved automatically: Classification stays in your hands.

The app also works offline, can be installed as a PWA, saves every change in the browser, comes in English, Brazilian Portuguese and Italian, and has Light, Dark and System themes.

## Tech stack

| Area            | Technology                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App             | [React 19](https://react.dev) with the [React Compiler](https://react.dev/learn/react-compiler), [TypeScript](https://www.typescriptlang.org) (strict)                                           |
| Build           | [Vite 8](https://vite.dev)                                                                                                                                                                       |
| Styling         | [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on [Radix UI](https://www.radix-ui.com), [Lucide](https://lucide.dev) icons, [Inter](https://rsms.me/inter/) font |
| Data            | [TanStack DB](https://tanstack.com/db) (IndexedDB for tasks, LocalStorage for preferences)                                                                                                       |
| Ordering        | [fractional-indexing](https://github.com/rocicorp/fractional-indexing)                                                                                                                           |
| Drag and drop   | [dnd-kit](https://dndkit.com) (planned, [#4](https://github.com/jenicarvalho/eisenhower-matrix/issues/4))                                                                                        |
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

**Works today** ([#2](https://github.com/jenicarvalho/eisenhower-matrix/issues/2)):

- The header with a large title that collapses into a sticky bar, the Inbox and an empty Matrix
- Adding a Task to the Inbox, saved in the browser across reloads
- Light, Dark and System themes, applied before the first paint
- Installing the app as a PWA and using it offline

**Planned:**

- Creation dialog and Classification into Quadrants ([#3](https://github.com/jenicarvalho/eisenhower-matrix/issues/3))
- Drag and drop between the Inbox and Quadrants, with manual ordering ([#4](https://github.com/jenicarvalho/eisenhower-matrix/issues/4))
- Task details, the Overdue badge, delete, and Quadrant entry rules ([#5](https://github.com/jenicarvalho/eisenhower-matrix/issues/5))
- Completing Tasks and the Archive ([#6](https://github.com/jenicarvalho/eisenhower-matrix/issues/6))
- Brazilian Portuguese (pt-BR) ([#7](https://github.com/jenicarvalho/eisenhower-matrix/issues/7))

## Contributing

Changes reach `main` only through pull requests. CI runs lint, typecheck, tests, the build and a Lighthouse audit, and every check must pass before a merge. Each push to `main` deploys to GitHub Pages.

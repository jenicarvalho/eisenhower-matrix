# Eisenhower Matrix

**Focus on what matters.**

A local-first web app for sorting tasks with the [Eisenhower Matrix](https://en.wikipedia.org/wiki/Time_management#Eisenhower_method). You decide what is urgent and what is important, and the matrix tells you whether to do the task, schedule it, delegate it or drop it.

It runs in the browser, works offline and can be installed as a PWA. There is no account and no server: your tasks never leave your device.

**Live app:** https://jenicarvalho.github.io/eisenhower-matrix/

## Screenshots

<!-- Add the images to docs/screenshots/ and replace the placeholders below. -->

| Light                                                                                 | Dark                                                                                |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| _Screenshot coming soon_ <!-- ![Matrix in light mode](docs/screenshots/light.png) --> | _Screenshot coming soon_ <!-- ![Matrix in dark mode](docs/screenshots/dark.png) --> |

| Mobile                                                                             | Archive                                                                          |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| _Screenshot coming soon_ <!-- ![Matrix on mobile](docs/screenshots/mobile.png) --> | _Screenshot coming soon_ <!-- ![Archive panel](docs/screenshots/archive.png) --> |

## How it works

The screen has an **Inbox** for tasks you have not classified yet, next to a 2×2 **Matrix**:

|                   | Urgent                    | Not urgent                          |
| ----------------- | ------------------------- | ----------------------------------- |
| **Important**     | **Do**: act on it now     | **Schedule**: plan a date for it    |
| **Not important** | **Delegate**: hand it off | **Eliminate**: consider dropping it |

1. **Capture.** Type a title in the Inbox and press Enter. A small dialog lets you add a description and a due date.
2. **Classify.** In the same dialog, answer **Urgent?** and **Important?** (Yes / No / Skip). With both answered, the task goes straight to its quadrant. If you skip either one, it waits in the Inbox.
3. **Organize.** Drag tasks between the Inbox and the quadrants, or reorder them within a list. This works with a mouse, on touch screens and from the keyboard.
4. **Finish.** Tick a task to complete it. Completed tasks are struck through and sink to the bottom of their list. Archive them with **Clear completed**, then restore or permanently delete them from the **Archive** panel.

Each quadrant has its own behavior:

- **Do** is a plain list.
- **Schedule** asks for a date, so every scheduled task has one.
- **Delegate** asks who the task was handed to and shows it on the card.
- **Eliminate** has an **Archive all** button.

Tasks whose due date has passed get a red **Overdue** badge. They are never moved automatically: classification stays in your hands.

### Other features

- **Offline and installable.** The app is a PWA that keeps working after the first visit and updates itself when a new version is deployed.
- **Saved automatically.** Tasks live in IndexedDB and stay in sync across open tabs.
- **Two languages.** English and Brazilian Portuguese. On the first visit, the language follows your browser.
- **Light, dark or system theme**, applied before the first paint so the screen never flashes.
- **Accessible.** Full keyboard support, drag-and-drop announcements for screen readers, and the page language follows the selected locale.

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

| Command          | What it does                                                 |
| ---------------- | ------------------------------------------------------------ |
| `pnpm dev`       | Starts the development server                                |
| `pnpm build`     | Compiles the messages, type-checks and builds for production |
| `pnpm preview`   | Serves the production build locally                          |
| `pnpm test`      | Runs the tests once (`pnpm test:watch` for watch mode)       |
| `pnpm typecheck` | Compiles the messages and runs the TypeScript checker        |
| `pnpm lint`      | Checks lint, formatting and import order                     |
| `pnpm format`    | Fixes everything that can be fixed automatically             |

## Project status

The app is being built in vertical slices, each tracked as a GitHub issue. The full product spec is in [issue #1](https://github.com/jenicarvalho/eisenhower-matrix/issues/1), and the remaining work is in the [open issues](https://github.com/jenicarvalho/eisenhower-matrix/issues).

## Contributing

Changes reach `main` only through pull requests. CI runs lint, typecheck, tests, the build and a Lighthouse audit, and every check must pass before a merge. Each push to `main` deploys to GitHub Pages.

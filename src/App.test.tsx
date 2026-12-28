import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { installMatchMedia, setSystemDark } from "@/test/match-media";
import { renderApp } from "@/test/render-app";

function inbox() {
  return screen.getByRole("region", { name: "Inbox" });
}

function inboxTaskTitles() {
  return taskTitles(inbox());
}

/** A Classification answer as its button reads on screen. */
type AnswerLabel = "Yes" | "No" | "Skip";

const QUADRANTS = ["Do", "Schedule", "Delegate", "Eliminate"];

function quadrant(name: string) {
  return within(screen.getByRole("region", { name: "Matrix" })).getByRole("region", { name });
}

function taskTitles(list: HTMLElement) {
  return within(list)
    .queryAllByRole("listitem")
    .map((item) => item.textContent);
}

async function answer(
  user: UserEvent,
  dialog: HTMLElement,
  question: "Urgent?" | "Important?",
  label: AnswerLabel,
) {
  const group = within(dialog).getByRole("radiogroup", { name: question });
  await user.click(within(group).getByRole("radio", { name: label }));
}

/**
 * Types a title into the quick-add, presses Enter, answers the creation dialog's questions
 * (left unanswered when omitted) and saves.
 */
async function addTask(
  user: UserEvent,
  title: string,
  answers: { urgent?: AnswerLabel; important?: AnswerLabel } = {},
) {
  await user.type(screen.getByRole("textbox", { name: "Add a task" }), `${title}{Enter}`);
  const dialog = await screen.findByRole("dialog", { name: "New task" });
  if (answers.urgent) await answer(user, dialog, "Urgent?", answers.urgent);
  if (answers.important) await answer(user, dialog, "Important?", answers.important);
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

describe("Inbox quick-add", () => {
  it("opens the creation dialog prefilled with the title, and keeps the field ready after saving", async () => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });

    await user.type(field, "Write report{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(within(dialog).getByRole("textbox", { name: "Title" })).toHaveValue("Write report");

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(inbox()).findByText("Write report")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(field).toHaveValue("");
    // The dialog hands focus back once it has finished closing.
    await waitFor(() => expect(field).toHaveFocus());

    await user.type(field, "Call the bank{Enter}");
    await user.click(await screen.findByRole("button", { name: "Save" }));
    await within(inbox()).findByText("Call the bank");
    expect(inboxTaskTitles()).toEqual(["Call the bank", "Write report"]);
  });

  it("ignores empty and whitespace-only titles", async () => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });

    await user.type(field, "{Enter}");
    await user.type(field, "   {Enter}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.clear(field);
    await user.type(field, "Real task{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.clear(within(dialog).getByRole("textbox", { name: "Title" }));
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
  });
});

describe("Creation dialog", () => {
  it.each([
    [
      "Cancel",
      (user: UserEvent, dialog: HTMLElement) =>
        user.click(within(dialog).getByRole("button", { name: "Cancel" })),
    ],
    ["Esc", (user: UserEvent) => user.keyboard("{Escape}")],
  ])("creates nothing when closed with %s", async (_how, close) => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });
    await user.type(field, "Typo{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await answer(user, dialog, "Urgent?", "Yes");

    await close(user, dialog);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(inboxTaskTitles()).toEqual([]);
    for (const name of QUADRANTS) {
      expect(taskTitles(quadrant(name))).toEqual([]);
    }
    await waitFor(() => expect(field).toHaveFocus());
  });
});

describe("Optional details", () => {
  // Only checks that filling them in still creates the Task. Nothing shows the stored values
  // yet; assert them once task details land (#5).
  it("accepts a description and a due date when creating a Task", async () => {
    const { user } = await renderApp();
    await user.type(screen.getByRole("textbox", { name: "Add a task" }), "Renew passport{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "New task" });

    await user.type(within(dialog).getByRole("textbox", { name: "Description" }), "Bring photos");
    await user.type(within(dialog).getByLabelText("Due date"), "2027-03-15");
    expect(within(dialog).getByLabelText("Due date")).toHaveValue("2027-03-15");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(inbox()).findByText("Renew passport")).toBeVisible();
  });
});

describe("Classification", () => {
  it.each<[AnswerLabel, AnswerLabel, string]>([
    ["Yes", "Yes", "Do"],
    ["No", "Yes", "Schedule"],
    ["Yes", "No", "Delegate"],
    ["No", "No", "Eliminate"],
  ])("Urgent %s and Important %s places the Task in %s", async (urgent, important, target) => {
    const { user } = await renderApp();
    await addTask(user, "Plan the launch", { urgent, important });

    expect(await within(quadrant(target)).findByText("Plan the launch")).toBeVisible();
    expect(inboxTaskTitles()).toEqual([]);
    for (const other of QUADRANTS.filter((q) => q !== target)) {
      expect(taskTitles(quadrant(other))).toEqual([]);
    }
  });

  it.each<[AnswerLabel, AnswerLabel]>([
    ["Yes", "Skip"],
    ["Skip", "No"],
  ])("Urgent %s and Important %s leaves the Task in the Inbox", async (urgent, important) => {
    const { user } = await renderApp();
    await addTask(user, "Think it over", { urgent, important });

    expect(await within(inbox()).findByText("Think it over")).toBeVisible();
    for (const name of QUADRANTS) {
      expect(taskTitles(quadrant(name))).toEqual([]);
    }
  });
});

/**
 * Moves a Task with the keyboard: focus it, Space to pick it up, the given keys
 * (e.g. "[ArrowDown]"), then Space to drop. Up and Down move one place and flow
 * through the lists in reading order (Inbox, Do, Schedule, Delegate, Eliminate);
 * Left and Right jump to the previous or next list.
 */
async function dragWithKeyboard(user: UserEvent, title: string, keys: string) {
  screen.getByRole("button", { name: title }).focus();
  await user.keyboard(`[Space]${keys}[Space]`);
}

describe("Drag and drop with the keyboard", () => {
  it("moves a Task from the Inbox into a Quadrant", async () => {
    const { user } = await renderApp();
    await addTask(user, "Write report");

    await dragWithKeyboard(user, "Write report", "[ArrowDown]");

    expect(await within(quadrant("Do")).findByText("Write report")).toBeVisible();
    expect(inboxTaskTitles()).toEqual([]);
  });

  it("moves a Task between Quadrants and back to the Inbox, and keeps it there after a reload", async () => {
    const first = await renderApp();
    await addTask(first.user, "Book flights", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Do")).findByText("Book flights");

    await dragWithKeyboard(first.user, "Book flights", "[ArrowRight][ArrowDown]");
    expect(await within(quadrant("Delegate")).findByText("Book flights")).toBeVisible();
    expect(taskTitles(quadrant("Do"))).toEqual([]);

    await dragWithKeyboard(first.user, "Book flights", "[ArrowUp][ArrowUp][ArrowUp]");
    expect(await within(inbox()).findByText("Book flights")).toBeVisible();
    expect(taskTitles(quadrant("Delegate"))).toEqual([]);
    first.unmount();

    await renderApp();
    expect(await within(inbox()).findByText("Book flights")).toBeVisible();
    for (const name of QUADRANTS) {
      expect(taskTitles(quadrant(name))).toEqual([]);
    }
  });

  it("reorders Tasks within a list to the top, middle and bottom, and keeps the order after a reload", async () => {
    const first = await renderApp();
    for (const title of ["Third", "Second", "First"]) await addTask(first.user, title);
    await within(inbox()).findByText("First");
    expect(inboxTaskTitles()).toEqual(["First", "Second", "Third"]);

    await dragWithKeyboard(first.user, "Third", "[ArrowUp][ArrowUp]");
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Third", "First", "Second"]));

    await dragWithKeyboard(first.user, "Third", "[ArrowDown]");
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["First", "Third", "Second"]));

    await dragWithKeyboard(first.user, "First", "[ArrowDown][ArrowDown]");
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Third", "Second", "First"]));
    first.unmount();

    await renderApp();
    await within(inbox()).findByText("First");
    expect(inboxTaskTitles()).toEqual(["Third", "Second", "First"]);
  });

  it("drops a Task at a specific position in another list", async () => {
    const { user } = await renderApp();
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Call the plumber");
    await within(inbox()).findByText("Call the plumber");
    expect(taskTitles(quadrant("Do"))).toEqual(["Fix the leak", "Pay rent"]);

    await dragWithKeyboard(user, "Call the plumber", "[ArrowDown][ArrowDown]");

    await waitFor(() =>
      expect(taskTitles(quadrant("Do"))).toEqual(["Fix the leak", "Call the plumber", "Pay rent"]),
    );
    expect(inboxTaskTitles()).toEqual([]);
  });

  it("puts the Task back where it was when the drag is cancelled with Esc", async () => {
    const { user } = await renderApp();
    await addTask(user, "Second");
    await addTask(user, "First");
    await within(inbox()).findByText("First");

    screen.getByRole("button", { name: "First" }).focus();
    await user.keyboard("[Space][ArrowDown][ArrowDown]");
    await within(quadrant("Do")).findByText("First");
    await user.keyboard("[Escape]");

    await waitFor(() => expect(inboxTaskTitles()).toEqual(["First", "Second"]));
    expect(taskTitles(quadrant("Do"))).toEqual([]);
  });

  it("announces each step of a drag to screen readers", async () => {
    const { user } = await renderApp();
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Water the plants");
    await within(inbox()).findByText("Water the plants");
    const announcement = () => screen.getByRole("status");
    const card = screen.getByRole("button", { name: "Water the plants" });
    expect(card).toHaveAccessibleDescription(/To pick up a task, press Space/);

    card.focus();
    await user.keyboard("[Space]");
    expect(announcement()).toHaveTextContent(
      "Picked up Water the plants, position 1 of 1 in Inbox.",
    );
    await user.keyboard("[ArrowDown][ArrowDown]");
    expect(announcement()).toHaveTextContent("Water the plants moved to position 2 of 2 in Do.");
    await user.keyboard("[Space]");
    expect(announcement()).toHaveTextContent("Water the plants dropped at position 2 of 2 in Do.");

    // Dropped into another list, the card is a new element.
    screen.getByRole("button", { name: "Water the plants" }).focus();
    await user.keyboard("[Space][ArrowUp][Escape]");
    expect(announcement()).toHaveTextContent(
      "Moving Water the plants was cancelled. It is back in Do.",
    );
  });
});

describe("Task counts", () => {
  it("shows how many Tasks the Inbox and each Quadrant hold", async () => {
    const { user } = await renderApp();
    await addTask(user, "Sort the mail");
    await addTask(user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await addTask(user, "File taxes", { urgent: "Yes", important: "Yes" });

    await within(quadrant("Do")).findByText("File taxes");
    expect(within(inbox()).getByText("1 task")).toBeInTheDocument();
    expect(within(quadrant("Do")).getByText("2 tasks")).toBeInTheDocument();
    for (const name of ["Schedule", "Delegate", "Eliminate"]) {
      expect(within(quadrant(name)).getByText("0 tasks")).toBeInTheDocument();
    }
  });
});

describe("Persistence", () => {
  it("keeps Tasks and their order after the app is unmounted and mounted again", async () => {
    const first = await renderApp();
    await addTask(first.user, "Older");
    await addTask(first.user, "Newer");
    await within(inbox()).findByText("Newer");
    first.unmount();

    await renderApp();
    await within(inbox()).findByText("Older");
    expect(inboxTaskTitles()).toEqual(["Newer", "Older"]);
  });

  it("keeps classified Tasks in their Quadrant, newest at the top, after a reload", async () => {
    const first = await renderApp();
    await addTask(first.user, "File taxes", { urgent: "Yes", important: "Yes" });
    await addTask(first.user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Do")).findByText("Fix the leak");
    expect(taskTitles(quadrant("Do"))).toEqual(["Fix the leak", "File taxes"]);
    first.unmount();

    await renderApp();
    await within(quadrant("Do")).findByText("File taxes");
    expect(taskTitles(quadrant("Do"))).toEqual(["Fix the leak", "File taxes"]);
    expect(inboxTaskTitles()).toEqual([]);
  });
});

describe("Layout", () => {
  it("shows the title, the tagline and an empty Matrix with the four Quadrants", async () => {
    await renderApp();

    expect(screen.getByRole("heading", { level: 1, name: "Eisenhower Matrix" })).toBeVisible();
    expect(screen.getByText("Focus on what matters.")).toBeVisible();

    const matrix = screen.getByRole("region", { name: "Matrix" });
    for (const name of QUADRANTS) {
      const quadrant = within(matrix).getByRole("region", { name });
      expect(within(quadrant).queryAllByRole("listitem")).toHaveLength(0);
      expect(within(quadrant).getByText("Drop tasks here")).toBeVisible();
    }
  });
});

describe("Theme", () => {
  const html = document.documentElement;

  it("follows the OS color scheme live by default", async () => {
    installMatchMedia({ dark: true });
    await renderApp();

    expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
    expect(html).toHaveClass("dark");

    act(() => setSystemDark(false));
    expect(html).not.toHaveClass("dark");

    act(() => setSystemDark(true));
    expect(html).toHaveClass("dark");
  });

  it("applies an explicit choice over the OS setting and remembers it", async () => {
    installMatchMedia({ dark: true });
    const first = await renderApp();

    await first.user.click(screen.getByRole("radio", { name: "Light" }));
    expect(html).not.toHaveClass("dark");

    await first.user.click(screen.getByRole("radio", { name: "Dark" }));
    expect(html).toHaveClass("dark");
    act(() => setSystemDark(false));
    expect(html).toHaveClass("dark");
    first.unmount();

    html.className = "";
    await renderApp();
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(html).toHaveClass("dark");
  });

  it("applies the remembered choice from the head script, before the app mounts", async () => {
    installMatchMedia({ dark: false });
    const first = await renderApp();
    await first.user.click(screen.getByRole("radio", { name: "Dark" }));
    first.unmount();

    html.className = "";
    runHeadThemeScript();
    expect(html).toHaveClass("dark");
  });
});

/** Runs the inline theme script from index.html, as the browser does before first paint. */
function runHeadThemeScript() {
  const source = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
  const script = source.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (!script) throw new Error("No inline script in index.html");
  new Function(script)();
}

describe("Storage failure", () => {
  it("tells the user when the browser's storage can't be opened", async () => {
    // Stand-in for a browser that refuses IndexedDB (e.g. some private modes).
    globalThis.indexedDB = {
      open() {
        throw new DOMException("IndexedDB is disabled", "InvalidStateError");
      },
    } as unknown as IDBFactory;
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your tasks can't be saved in this browser.",
    );
  });
});

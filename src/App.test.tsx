import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { installLayout } from "@/test/layout";
import { installMatchMedia, setSystemDark } from "@/test/match-media";
import { renderApp } from "@/test/render-app";

function inbox() {
  return screen.getByRole("region", { name: "Inbox" });
}

function inboxTaskTitles() {
  return taskTitles(inbox());
}

/** The card of the Task with this title: the button that opens it and picks it up. */
function taskCard(title: string) {
  return screen.findByRole("button", { name: title });
}

/** A Classification answer as its button reads on screen. */
type AnswerLabel = "Yes" | "No" | "Skip";

const QUADRANTS = ["Do", "Schedule", "Delegate", "Eliminate"];

function quadrant(name: string) {
  return within(screen.getByRole("region", { name: "Matrix" })).getByRole("region", { name });
}

/** The titles of a list's Tasks, top to bottom: each card's accessible name. */
function taskTitles(list: HTMLElement) {
  return within(list)
    .queryAllByRole("listitem")
    .map((item) => {
      const card = within(item).getAllByRole("button")[0] as HTMLElement;
      // The card is named by its title (aria-labelledby), so badges don't leak into the name.
      const labelledBy = card.getAttribute("aria-labelledby");
      return (labelledBy && document.getElementById(labelledBy)?.textContent) || card.textContent;
    });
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

/** Types a title into the quick-add and presses Enter; returns the creation dialog. */
async function openCreation(user: UserEvent, title: string) {
  await user.type(screen.getByRole("textbox", { name: "Add a task" }), `${title}{Enter}`);
  const dialog = await screen.findByRole("dialog", { name: "New task" });
  await waitForOpeningFocus(within(dialog).getByRole("textbox", { name: "Title" }));
  return dialog;
}

/**
 * Waits for a dialog to move focus to its first field, as a user would before typing. The
 * dialog focuses (and selects) that field just after opening, so typing earlier can lose keys.
 */
async function waitForOpeningFocus(field: HTMLElement) {
  await waitFor(() => expect(field).toHaveFocus());
}

/**
 * Types a title into the quick-add, presses Enter, answers the creation dialog's questions
 * (left unanswered when omitted) and saves.
 */
async function addTask(
  user: UserEvent,
  title: string,
  details: {
    urgent?: AnswerLabel;
    important?: AnswerLabel;
    description?: string;
    dueDate?: string;
    delegatedTo?: string;
  } = {},
) {
  const dialog = await openCreation(user, title);
  if (details.description) {
    await user.type(
      within(dialog).getByRole("textbox", { name: "Description" }),
      details.description,
    );
  }
  if (details.dueDate) await user.type(within(dialog).getByLabelText("Due date"), details.dueDate);
  if (details.urgent) await answer(user, dialog, "Urgent?", details.urgent);
  if (details.important) await answer(user, dialog, "Important?", details.important);
  if (details.delegatedTo) {
    await user.type(
      within(dialog).getByRole("textbox", { name: "Delegated to" }),
      details.delegatedTo,
    );
  }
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

describe("First-run hints", () => {
  const FIRST_MOVE_HINT = "Drag a task into a Quadrant. On touch, press and hold.";

  /** The ↵ key cap in the quick-add field, if it is shown. */
  function enterCue() {
    return within(inbox()).queryByText("↵");
  }

  it("shows a ↵ cue in the quick-add field only while it has text, hidden from screen readers", async () => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });
    expect(enterCue()).not.toBeInTheDocument();

    await user.type(field, "   ");
    expect(enterCue()).not.toBeInTheDocument();

    await user.type(field, "Write report");
    expect(enterCue()).toBeVisible();
    expect(enterCue()?.closest("[aria-hidden='true']")).not.toBeNull();
    // The field keeps its own name: the cue adds nothing for screen readers.
    expect(screen.getByRole("textbox", { name: "Add a task" })).toBe(field);

    await user.clear(field);
    expect(enterCue()).not.toBeInTheDocument();
  });

  it("hints how to move Tasks while the Inbox has some and none has been moved yet", async () => {
    const { user } = await renderApp();
    expect(screen.queryByText(FIRST_MOVE_HINT)).not.toBeInTheDocument();

    await addTask(user, "Write report");
    expect(within(inbox()).getByText(FIRST_MOVE_HINT)).toBeVisible();

    // A cancelled move isn't a move.
    screen.getByRole("button", { name: "Write report" }).focus();
    await user.keyboard("[Space][ArrowRight][Escape]");
    expect(within(inbox()).getByText(FIRST_MOVE_HINT)).toBeVisible();
  });

  it("drops the hint for good after the first move, keeping the theme", async () => {
    const first = await renderApp();
    await first.user.click(screen.getByRole("radio", { name: "Dark" }));
    await addTask(first.user, "Write report");
    await addTask(first.user, "Call the bank");

    await dragWithKeyboard(first.user, "Call the bank", "[ArrowRight]");
    await within(quadrant("Do")).findByText("Call the bank");
    expect(screen.queryByText(FIRST_MOVE_HINT)).not.toBeInTheDocument();
    first.unmount();

    // Remembering the move keeps the theme chosen before it.
    const second = await renderApp();
    expect(await within(inbox()).findByText("Write report")).toBeVisible();
    expect(screen.queryByText(FIRST_MOVE_HINT)).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();

    // And a later theme change keeps the move remembered.
    await second.user.click(screen.getByRole("radio", { name: "Light" }));
    second.unmount();
    await renderApp();
    expect(await within(inbox()).findByText("Write report")).toBeVisible();
    expect(screen.queryByText(FIRST_MOVE_HINT)).not.toBeInTheDocument();
  });

  it("drops the hint once a move confirmed through an entry prompt lands", async () => {
    const { user } = await renderApp();
    await addTask(user, "Book flights");

    await dragWithKeyboard(user, "Book flights", "[ArrowRight][ArrowDown]");
    await answerDelegatePrompt(user, "Ann");
    await within(quadrant("Delegate")).findByText("Book flights");
    await addTask(user, "Call the bank");
    expect(screen.queryByText(FIRST_MOVE_HINT)).not.toBeInTheDocument();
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

describe("Due-date badge", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** The due-date badge showing `date` on a card: the date and its calendar icon. */
  function dueBadge(card: HTMLElement, date: string) {
    return within(card).getByText(date).parentElement;
  }

  /** Fixes "today" (local time) without faking the timers user-event and waitFor rely on. */
  function setToday(date: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${date}T09:00:00`));
  }

  it("shows the due date in the locale's format", async () => {
    setToday("2027-03-01");
    const { user } = await renderApp();
    await addTask(user, "Renew passport", { description: "Bring photos", dueDate: "2027-03-15" });

    const card = await taskCard("Renew passport");
    expect(within(card).getByText("Mar 15")).toBeVisible();
    expect(card).toHaveAccessibleDescription(/Due Mar 15/);
    expect(dueBadge(card, "Mar 15")).not.toHaveClass("text-destructive");
  });

  it("turns red when the Task is Overdue, and stays in its Quadrant", async () => {
    setToday("2027-03-01");
    const { user } = await renderApp();
    await addTask(user, "File taxes", { urgent: "Yes", important: "Yes", dueDate: "2027-02-28" });
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes", dueDate: "2027-03-01" });

    const overdue = await taskCard("File taxes");
    expect(dueBadge(overdue, "Feb 28")).toHaveClass("text-destructive");
    expect(overdue).toHaveAccessibleDescription(/Overdue since Feb 28/);
    // Due today is not Overdue yet.
    const today = await taskCard("Pay rent");
    expect(dueBadge(today, "Mar 1")).not.toHaveClass("text-destructive");
    expect(taskTitles(quadrant("Do"))).toEqual(["Pay rent", "File taxes"]);
  });

  it("adds the year for dates outside the current year", async () => {
    setToday("2027-03-01");
    const { user } = await renderApp();
    await addTask(user, "Plan the trip", { dueDate: "2028-01-05" });

    expect(within(await taskCard("Plan the trip")).getByText("Jan 5, 2028")).toBeVisible();
  });
});

describe("Schedule sorted by due date", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Adds a Task that resolves to Schedule (Urgent=No, Important=Yes) with this due date. */
  function schedule(user: UserEvent, title: string, dueDate: string) {
    return addTask(user, title, { urgent: "No", important: "Yes", dueDate });
  }

  it("lists the nearest due date first and the most distant last, Overdue on top", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-01T09:00:00"));
    const { user } = await renderApp();
    await schedule(user, "Plan the offsite", "2027-06-10");
    await schedule(user, "Renew passport", "2027-02-20");
    await schedule(user, "Book the dentist", "2027-03-15");
    await within(quadrant("Schedule")).findByText("Book the dentist");

    expect(taskTitles(quadrant("Schedule"))).toEqual([
      "Renew passport",
      "Book the dentist",
      "Plan the offsite",
    ]);
    expect(await taskCard("Renew passport")).toHaveAccessibleDescription(/Overdue since Feb 20/);
  });

  it("leaves the other Quadrants in manual order, whatever their due dates", async () => {
    const { user } = await renderApp();
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes", dueDate: "2027-03-01" });
    await addTask(user, "Fix the leak", { urgent: "Yes", important: "Yes", dueDate: "2027-06-10" });
    await within(quadrant("Do")).findByText("Fix the leak");

    // Newest on top, though its date is the later one.
    expect(taskTitles(quadrant("Do"))).toEqual(["Fix the leak", "Pay rent"]);
  });

  it("keeps the manual order for Tasks due the same day, newest on top", async () => {
    const { user } = await renderApp();
    await schedule(user, "Plan the offsite", "2027-06-10");
    await schedule(user, "Book the venue", "2027-03-15");
    await schedule(user, "Send invites", "2027-03-15");
    await within(quadrant("Schedule")).findByText("Send invites");

    expect(taskTitles(quadrant("Schedule"))).toEqual([
      "Send invites",
      "Book the venue",
      "Plan the offsite",
    ]);
  });

  it("keeps completed Tasks below the open ones, also by due date", async () => {
    const { user } = await renderApp();
    await schedule(user, "Plan the offsite", "2027-06-10");
    await schedule(user, "Renew passport", "2027-02-20");
    await schedule(user, "Book the dentist", "2027-03-15");
    await schedule(user, "Buy a gift", "2027-04-01");
    await within(quadrant("Schedule")).findByText("Buy a gift");

    for (const title of ["Plan the offsite", "Renew passport"]) {
      await user.click(completeToggle(title));
    }

    await waitFor(() =>
      expect(taskTitles(quadrant("Schedule"))).toEqual([
        "Book the dentist",
        "Buy a gift",
        "Renew passport",
        "Plan the offsite",
      ]),
    );
  });

  it("moves a Task to its new place when its due date is edited", async () => {
    const { user } = await renderApp();
    await schedule(user, "Plan the offsite", "2027-06-10");
    await schedule(user, "Book the dentist", "2027-03-15");
    await within(quadrant("Schedule")).findByText("Book the dentist");

    await user.click(await taskCard("Plan the offsite"));
    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    const dueDate = within(dialog).getByLabelText("Due date");
    await user.clear(dueDate);
    await user.type(dueDate, "2027-03-01");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(taskTitles(quadrant("Schedule"))).toEqual(["Plan the offsite", "Book the dentist"]),
    );
  });

  it("drops a Task with a due date at its date's place, not where it was dropped", async () => {
    const { user } = await renderApp();
    await schedule(user, "Plan the offsite", "2027-06-10");
    await schedule(user, "Book the dentist", "2027-03-15");
    await addTask(user, "Buy a gift", { dueDate: "2027-04-01" });
    await within(inbox()).findByText("Buy a gift");

    await dragWithKeyboard(user, "Buy a gift", "[ArrowRight][ArrowRight]");

    await waitFor(() =>
      expect(taskTitles(quadrant("Schedule"))).toEqual([
        "Book the dentist",
        "Buy a gift",
        "Plan the offsite",
      ]),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Buy a gift dropped at position 2 of 3 in Schedule.",
    );
  });

  it("places a Task at its date once the date prompt is answered", async () => {
    const { user } = await renderApp();
    await schedule(user, "Plan the offsite", "2027-06-10");
    await schedule(user, "Book the dentist", "2027-03-15");
    await addTask(user, "Buy a gift");
    await within(inbox()).findByText("Buy a gift");
    const announcement = () => screen.getByRole("status");

    // Without a date there is no place to name yet, on screen or out loud.
    screen.getByRole("button", { name: "Buy a gift" }).focus();
    await user.keyboard("[Space][ArrowRight][ArrowRight]");
    expect(announcement()).toHaveTextContent("Buy a gift moved to Schedule.");
    expect(screen.getByText("In Schedule")).toBeInTheDocument();
    await user.keyboard("[Space]");
    expect(announcement()).toHaveTextContent("Buy a gift dropped in Schedule.");
    // As in `dragWithKeyboard`: let dnd-kit hand focus back before typing into the prompt.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const prompt = await screen.findByRole("dialog", { name: "When is it due?" });
    await waitForOpeningFocus(within(prompt).getByLabelText("Due date"));
    await user.type(within(prompt).getByLabelText("Due date"), "2027-04-01");
    await user.click(within(prompt).getByRole("button", { name: "Move" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(taskTitles(quadrant("Schedule"))).toEqual([
        "Book the dentist",
        "Buy a gift",
        "Plan the offsite",
      ]),
    );
  });

  it("can't reorder Tasks within Schedule: Up and Down leave it, and the Task keeps its place", async () => {
    const { user } = await renderApp();
    // Created in date order: by hand, the newest would be on top instead.
    await schedule(user, "Book the dentist", "2027-03-15");
    await schedule(user, "Plan the offsite", "2027-06-10");
    await within(quadrant("Schedule")).findByText("Plan the offsite");
    const announcement = () => screen.getByRole("status");

    screen.getByRole("button", { name: "Book the dentist" }).focus();
    await user.keyboard("[Space]");
    expect(announcement()).toHaveTextContent(
      "Picked up Book the dentist, position 1 of 2 in Schedule.",
    );
    await user.keyboard("[ArrowDown]");
    expect(announcement()).toHaveTextContent(
      "Book the dentist moved to position 1 of 1 in Eliminate.",
    );
    await user.keyboard("[ArrowUp]");
    expect(announcement()).toHaveTextContent(
      "Book the dentist moved to position 1 of 2 in Schedule.",
    );
    await user.keyboard("[Space]");
    expect(announcement()).toHaveTextContent(
      "Book the dentist dropped at position 1 of 2 in Schedule.",
    );
    expect(taskTitles(quadrant("Schedule"))).toEqual(["Book the dentist", "Plan the offsite"]);

    await dragWithKeyboard(user, "Plan the offsite", "[ArrowDown]");
    await waitFor(() => expect(taskTitles(quadrant("Eliminate"))).toEqual(["Plan the offsite"]));
    expect(taskTitles(quadrant("Schedule"))).toEqual(["Book the dentist"]);
  });
});

describe("Quadrant entry rules when creating", () => {
  it("asks for a due date before saving a Task that resolves to Schedule", async () => {
    const { user } = await renderApp();
    const dialog = await openCreation(user, "Plan the offsite");
    await answer(user, dialog, "Urgent?", "No");
    await answer(user, dialog, "Important?", "Yes");

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Scheduled tasks need a due date.");
    expect(within(dialog).getByLabelText("Due date")).toHaveFocus();
    // Not created: no card, even behind the modal dialog.
    expect(screen.queryByRole("button", { name: "Plan the offsite", hidden: true })).toBeNull();

    await user.type(within(dialog).getByLabelText("Due date"), "2027-03-15");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(quadrant("Schedule")).findByText("Plan the offsite")).toBeVisible();
  });

  it("asks who a Task that resolves to Delegate goes to, and shows it on the card", async () => {
    const { user } = await renderApp();
    const dialog = await openCreation(user, "Book the venue");
    expect(within(dialog).queryByRole("textbox", { name: "Delegated to" })).not.toBeInTheDocument();
    await answer(user, dialog, "Urgent?", "Yes");
    await answer(user, dialog, "Important?", "No");

    const delegatedTo = within(dialog).getByRole("textbox", { name: "Delegated to" });
    await user.type(delegatedTo, "   ");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Enter who the task is delegated to.",
    );
    expect(delegatedTo).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Book the venue", hidden: true })).toBeNull();

    await user.type(delegatedTo, "Ann");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    const card = await taskCard("Book the venue");
    expect(within(quadrant("Delegate")).getByText("Ann")).toBeVisible();
    expect(card).toHaveAccessibleDescription(/Delegated to Ann/);
  });
});

describe("Edit dialog", () => {
  it("changes the title, description and due date, and keeps them after a reload", async () => {
    const first = await renderApp();
    await addTask(first.user, "Renew pasport", { description: "Bring photos" });

    await first.user.click(await taskCard("Renew pasport"));
    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    expect(within(dialog).getByRole("textbox", { name: "Title" })).toHaveValue("Renew pasport");
    expect(within(dialog).getByRole("textbox", { name: "Description" })).toHaveValue(
      "Bring photos",
    );
    expect(within(dialog).getByLabelText("Due date")).toHaveValue("");

    const title = within(dialog).getByRole("textbox", { name: "Title" });
    await first.user.clear(title);
    await first.user.type(title, "Renew passport");
    await first.user.type(
      within(dialog).getByRole("textbox", { name: "Description" }),
      " and the old one",
    );
    await first.user.type(within(dialog).getByLabelText("Due date"), "2027-03-15");
    await first.user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(inboxTaskTitles()).toEqual(["Renew passport"]);
    expect(await taskCard("Renew passport")).toHaveAccessibleDescription(/Due Mar 15/);
    first.unmount();

    const second = await renderApp();
    await second.user.click(await taskCard("Renew passport"));
    const reopened = await screen.findByRole("dialog", { name: "Edit task" });
    expect(within(reopened).getByRole("textbox", { name: "Description" })).toHaveValue(
      "Bring photos and the old one",
    );
    expect(within(reopened).getByLabelText("Due date")).toHaveValue("2027-03-15");
  });

  it("opens with Enter, clears the due date, and discards changes on Cancel", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants", { dueDate: "2027-03-15" });

    (await taskCard("Water the plants")).focus();
    await user.keyboard("{Enter}");
    let dialog = await screen.findByRole("dialog", { name: "Edit task" });
    await user.type(within(dialog).getByRole("textbox", { name: "Title" }), " twice");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(inboxTaskTitles()).toEqual(["Water the plants"]);

    await user.click(await taskCard("Water the plants"));
    dialog = await screen.findByRole("dialog", { name: "Edit task" });
    await user.clear(within(dialog).getByLabelText("Due date"));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await taskCard("Water the plants")).not.toHaveAccessibleDescription(/Due/);
  });

  it("hands focus back to the Task card however it was opened and closed", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    await addTask(user, "Call the bank");
    const card = await taskCard("Water the plants");

    const ways: { open: "Enter" | "click"; close: { key: string } | { button: string } }[] = [
      { open: "Enter", close: { key: "[Escape]" } },
      { open: "Enter", close: { button: "Cancel" } },
      { open: "Enter", close: { button: "Save" } },
      { open: "click", close: { key: "[Escape]" } },
    ];
    for (const { open, close } of ways) {
      if (open === "click") {
        await user.click(card);
      } else {
        card.focus();
        await user.keyboard("{Enter}");
      }
      const dialog = await screen.findByRole("dialog", { name: "Edit task" });
      await waitForOpeningFocus(within(dialog).getByRole("textbox", { name: "Title" }));
      if ("key" in close) await user.keyboard(close.key);
      else await user.click(within(dialog).getByRole("button", { name: close.button }));

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await waitFor(() => expect(card).toHaveFocus());
    }
  });
});

describe("Edit dialog and Quadrant rules", () => {
  it("blocks clearing the due date of a Schedule Task", async () => {
    const { user } = await renderApp();
    await addTask(user, "Dentist", { urgent: "No", important: "Yes", dueDate: "2027-03-15" });

    await user.click(await taskCard("Dentist"));
    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    await user.clear(within(dialog).getByLabelText("Due date"));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent("Scheduled tasks need a due date.");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await taskCard("Dentist")).toHaveAccessibleDescription(/Due Mar 15/);
  });

  it('changes "Delegated to" for a Delegate Task, and keeps it after a reload', async () => {
    const first = await renderApp();
    await addTask(first.user, "Book the venue", {
      urgent: "Yes",
      important: "No",
      delegatedTo: "Ann",
    });

    await first.user.click(await taskCard("Book the venue"));
    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    const field = within(dialog).getByRole("textbox", { name: "Delegated to" });
    expect(field).toHaveValue("Ann");
    await first.user.clear(field);
    await first.user.type(field, "Bea");
    await first.user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(quadrant("Delegate")).findByText("Bea")).toBeVisible();
    first.unmount();
    await renderApp();
    expect(await within(quadrant("Delegate")).findByText("Bea")).toBeVisible();
  });

  it('shows no "Delegated to" field outside Delegate', async () => {
    const { user } = await renderApp();
    await addTask(user, "Sort the mail");

    await user.click(await taskCard("Sort the mail"));
    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    expect(within(dialog).queryByRole("textbox", { name: "Delegated to" })).not.toBeInTheDocument();
  });
});

describe("Delete", () => {
  async function deleteFromMenu(user: UserEvent, title: string) {
    await user.click(screen.getByRole("button", { name: `More actions for ${title}` }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    return screen.findByRole("alertdialog", { name: "Delete task?" });
  }

  it("deletes a Task from its card menu after confirming, for good", async () => {
    const first = await renderApp();
    await addTask(first.user, "Old idea");
    await addTask(first.user, "Keep me");
    await within(inbox()).findByText("Keep me");

    let confirm = await deleteFromMenu(first.user, "Old idea");
    expect(confirm).toHaveTextContent("“Old idea” will be deleted permanently.");
    await first.user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(inboxTaskTitles()).toEqual(["Keep me", "Old idea"]);

    confirm = await deleteFromMenu(first.user, "Old idea");
    await first.user.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Keep me"]));
    first.unmount();

    await renderApp();
    await within(inbox()).findByText("Keep me");
    expect(inboxTaskTitles()).toEqual(["Keep me"]);
  });

  it("hands focus back to the card menu on Cancel, and to the next card once deleted", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    await addTask(user, "Old idea");
    await addTask(user, "Call the bank");
    await within(inbox()).findByText("Call the bank");

    let confirm = await deleteFromMenu(user, "Old idea");
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "More actions for Old idea" })).toHaveFocus(),
    );

    confirm = await deleteFromMenu(user, "Old idea");
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Call the bank", "Water the plants"]));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Water the plants" })).toHaveFocus(),
    );
  });

  it("hands focus to the card above once the last card of a list is deleted", async () => {
    const { user } = await renderApp();
    await addTask(user, "Old idea");
    await addTask(user, "Call the bank");
    await within(inbox()).findByText("Call the bank");

    const confirm = await deleteFromMenu(user, "Old idea");
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Call the bank"]));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Call the bank" })).toHaveFocus(),
    );
  });

  it("hands focus to the quick-add once the only Task is deleted", async () => {
    const { user } = await renderApp();
    await addTask(user, "Old idea");
    await within(inbox()).findByText("Old idea");

    const confirm = await deleteFromMenu(user, "Old idea");
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(inboxTaskTitles()).toEqual([]));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Add a task" })).toHaveFocus());
  });
});

function completeToggle(title: string) {
  return screen.getByRole("checkbox", { name: `Complete “${title}”` });
}

describe("Completing", () => {
  it("strikes a ticked Task through and sinks it below the open ones; unticking reopens it, and both persist", async () => {
    const first = await renderApp();
    await addTask(first.user, "Walk the dog");
    await addTask(first.user, "Pay rent");
    await addTask(first.user, "Buy milk");
    await within(inbox()).findByText("Buy milk");
    expect(inboxTaskTitles()).toEqual(["Buy milk", "Pay rent", "Walk the dog"]);

    await first.user.click(completeToggle("Buy milk"));
    await waitFor(() =>
      expect(inboxTaskTitles()).toEqual(["Pay rent", "Walk the dog", "Buy milk"]),
    );
    expect(completeToggle("Buy milk")).toBeChecked();
    expect(completeToggle("Pay rent")).not.toBeChecked();
    first.unmount();

    const second = await renderApp();
    await within(inbox()).findByText("Buy milk");
    expect(inboxTaskTitles()).toEqual(["Pay rent", "Walk the dog", "Buy milk"]);
    expect(completeToggle("Buy milk")).toBeChecked();

    await second.user.click(completeToggle("Buy milk"));
    await waitFor(() => expect(completeToggle("Buy milk")).not.toBeChecked());
    // Reopened, it leaves the bottom for the end of the open Tasks; with nothing else
    // completed, that is where it already is.
    await second.user.click(completeToggle("Pay rent"));
    await waitFor(() =>
      expect(inboxTaskTitles()).toEqual(["Walk the dog", "Buy milk", "Pay rent"]),
    );
    second.unmount();

    await renderApp();
    await within(inbox()).findByText("Buy milk");
    expect(inboxTaskTitles()).toEqual(["Walk the dog", "Buy milk", "Pay rent"]);
    expect(completeToggle("Buy milk")).not.toBeChecked();
  });

  it("sinks completed Tasks to the bottom of a Quadrant too, without opening the Task", async () => {
    const { user } = await renderApp();
    await addTask(user, "File taxes", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Do")).findByText("Fix the leak");

    await user.click(completeToggle("Fix the leak"));
    await waitFor(() => expect(taskTitles(quadrant("Do"))).toEqual(["File taxes", "Fix the leak"]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps completed Tasks at the bottom when an open Task is dragged among them", async () => {
    const first = await renderApp();
    await addTask(first.user, "Pay rent");
    await addTask(first.user, "Buy milk");
    await within(inbox()).findByText("Buy milk");
    // Complete both, then reopen one, so the open Task was ordered after a completed one.
    await first.user.click(completeToggle("Pay rent"));
    await first.user.click(completeToggle("Buy milk"));
    await first.user.click(completeToggle("Pay rent"));
    await addTask(first.user, "Walk the dog");
    await waitFor(() =>
      expect(inboxTaskTitles()).toEqual(["Walk the dog", "Pay rent", "Buy milk"]),
    );

    // Between the open "Pay rent" and the completed "Buy milk", the end of the open Tasks.
    await dragWithKeyboard(first.user, "Walk the dog", "[ArrowDown]");
    await waitFor(() =>
      expect(inboxTaskTitles()).toEqual(["Pay rent", "Walk the dog", "Buy milk"]),
    );
    first.unmount();

    await renderApp();
    await within(inbox()).findByText("Buy milk");
    expect(inboxTaskTitles()).toEqual(["Pay rent", "Walk the dog", "Buy milk"]);
  });
});

describe("Clear completed", () => {
  it("archives completed Tasks from every list, and is disabled when there are none", async () => {
    const first = await renderApp();
    const clear = screen.getByRole("button", { name: "Clear completed" });
    expect(clear).toBeDisabled();

    await addTask(first.user, "Buy milk");
    await addTask(first.user, "Pay rent");
    await addTask(first.user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await addTask(first.user, "Drop the gym", { urgent: "No", important: "No" });
    await within(quadrant("Eliminate")).findByText("Drop the gym");
    expect(clear).toBeDisabled();

    await first.user.click(completeToggle("Buy milk"));
    await first.user.click(completeToggle("Fix the leak"));
    await waitFor(() => expect(clear).toBeEnabled());
    await first.user.click(clear);

    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Pay rent"]));
    expect(taskTitles(quadrant("Do"))).toEqual([]);
    expect(taskTitles(quadrant("Eliminate"))).toEqual(["Drop the gym"]);
    expect(clear).toBeDisabled();
    first.unmount();

    await renderApp();
    await within(inbox()).findByText("Pay rent");
    expect(inboxTaskTitles()).toEqual(["Pay rent"]);
    expect(taskTitles(quadrant("Do"))).toEqual([]);
  });
});

describe("Archive all on Eliminate", () => {
  it("archives every Task in Eliminate after confirming, and is disabled when Eliminate is empty", async () => {
    const first = await renderApp();
    const archiveAll = within(quadrant("Eliminate")).getByRole("button", { name: "Archive all" });
    expect(archiveAll).toBeDisabled();

    await addTask(first.user, "Drop the gym", { urgent: "No", important: "No" });
    await addTask(first.user, "Sort old photos", { urgent: "No", important: "No" });
    await addTask(first.user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Eliminate")).findByText("Sort old photos");
    await first.user.click(completeToggle("Drop the gym"));
    expect(archiveAll).toBeEnabled();

    await first.user.click(archiveAll);
    let confirm = await screen.findByRole("alertdialog", { name: "Archive all?" });
    expect(confirm).toHaveTextContent("The 2 tasks in Eliminate will move to the Archive.");
    await first.user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(taskTitles(quadrant("Eliminate"))).toEqual(["Sort old photos", "Drop the gym"]);

    await first.user.click(archiveAll);
    confirm = await screen.findByRole("alertdialog", { name: "Archive all?" });
    await first.user.click(within(confirm).getByRole("button", { name: "Archive all" }));

    await waitFor(() => expect(taskTitles(quadrant("Eliminate"))).toEqual([]));
    expect(taskTitles(quadrant("Do"))).toEqual(["Fix the leak"]);
    expect(archiveAll).toBeDisabled();
    first.unmount();

    const second = await renderApp();
    await within(quadrant("Do")).findByText("Fix the leak");
    expect(taskTitles(quadrant("Eliminate"))).toEqual([]);
    const archive = await openArchive(second.user);
    expect(within(archive).getAllByRole("listitem")).toHaveLength(2);
  });
});

async function openArchive(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Archive" }));
  return screen.findByRole("dialog", { name: "Archive" });
}

/** Expects the archived Tasks top to bottom: each row is named by its title and described by its origin. */
function expectArchived(archive: HTMLElement, rows: [title: string, origin: string][]) {
  const items = within(archive).queryAllByRole("listitem");
  expect(items).toHaveLength(rows.length);
  rows.forEach(([title, origin], i) => {
    expect(items[i]).toHaveAccessibleName(title);
    expect(items[i]).toHaveAccessibleDescription(`From ${origin}`);
  });
}

describe("Archive panel", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a friendly empty state when nothing is archived", async () => {
    const { user } = await renderApp();
    const archive = await openArchive(user);
    expect(within(archive).getByText("Nothing archived yet")).toBeVisible();
    expect(within(archive).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("lists archived Tasks newest-archived first, each with the list it came from", async () => {
    vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-03-01T09:00:00"));
    const { user } = await renderApp();
    await addTask(user, "Buy milk");
    await addTask(user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Do")).findByText("Fix the leak");

    await user.click(completeToggle("Buy milk"));
    await user.click(screen.getByRole("button", { name: "Clear completed" }));
    await waitFor(() => expect(inboxTaskTitles()).toEqual([]));
    vi.setSystemTime(new Date("2026-03-02T09:00:00"));
    await user.click(completeToggle("Fix the leak"));
    await user.click(screen.getByRole("button", { name: "Clear completed" }));
    await waitFor(() => expect(taskTitles(quadrant("Do"))).toEqual([]));

    const archive = await openArchive(user);
    expect(within(archive).queryByText("Nothing archived yet")).not.toBeInTheDocument();
    expectArchived(archive, [
      ["Fix the leak", "Do"],
      ["Buy milk", "Inbox"],
    ]);
  });
});

describe("Restore and permanent delete", () => {
  async function archiveEliminate(user: UserEvent) {
    await user.click(within(quadrant("Eliminate")).getByRole("button", { name: "Archive all" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Archive all?" });
    await user.click(within(confirm).getByRole("button", { name: "Archive all" }));
    await waitFor(() => expect(taskTitles(quadrant("Eliminate"))).toEqual([]));
  }

  it("restores a Task to the top of the list it was archived from, and keeps it there after a reload", async () => {
    const first = await renderApp();
    await addTask(first.user, "Drop the gym", { urgent: "No", important: "No" });
    await archiveEliminate(first.user);
    await addTask(first.user, "Sort old photos", { urgent: "No", important: "No" });
    await addTask(first.user, "Cancel magazines", { urgent: "No", important: "No" });
    await within(quadrant("Eliminate")).findByText("Cancel magazines");

    const archive = await openArchive(first.user);
    await first.user.click(within(archive).getByRole("button", { name: "Restore “Drop the gym”" }));
    await waitFor(() => expect(within(archive).queryAllByRole("listitem")).toHaveLength(0));
    expect(within(archive).getByText("Nothing archived yet")).toBeVisible();
    await first.user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    expect(taskTitles(quadrant("Eliminate"))).toEqual([
      "Drop the gym",
      "Cancel magazines",
      "Sort old photos",
    ]);
    first.unmount();

    await renderApp();
    await within(quadrant("Eliminate")).findByText("Drop the gym");
    expect(taskTitles(quadrant("Eliminate"))).toEqual([
      "Drop the gym",
      "Cancel magazines",
      "Sort old photos",
    ]);
  });

  it("deletes an archived Task for good after confirming", async () => {
    const first = await renderApp();
    await addTask(first.user, "Drop the gym", { urgent: "No", important: "No" });
    await addTask(first.user, "Sort old photos", { urgent: "No", important: "No" });
    await within(quadrant("Eliminate")).findByText("Sort old photos");
    await archiveEliminate(first.user);

    let archive = await openArchive(first.user);
    const deleteButton = () =>
      within(archive).getByRole("button", { name: "Delete “Drop the gym” permanently" });
    await first.user.click(deleteButton());
    let confirm = await screen.findByRole("alertdialog", { name: "Delete task?" });
    expect(confirm).toHaveTextContent("“Drop the gym” will be deleted permanently.");
    await first.user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(within(archive).getAllByRole("listitem")).toHaveLength(2);

    await first.user.click(deleteButton());
    confirm = await screen.findByRole("alertdialog", { name: "Delete task?" });
    await first.user.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(within(archive).getAllByRole("listitem")).toHaveLength(1));
    expect(within(archive).getByRole("listitem")).toHaveAccessibleName("Sort old photos");
    first.unmount();

    const second = await renderApp();
    expect(taskTitles(quadrant("Eliminate"))).toEqual([]);
    archive = await openArchive(second.user);
    expect(within(archive).getAllByRole("listitem")).toHaveLength(1);
    expect(within(archive).getByRole("listitem")).toHaveAccessibleName("Sort old photos");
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
    // Schedule needs a due date and Delegate "Delegated to" (see Quadrant entry rules).
    await addTask(user, "Plan the launch", {
      urgent,
      important,
      dueDate: target === "Schedule" ? "2027-03-15" : undefined,
      delegatedTo: target === "Delegate" ? "Ann" : undefined,
    });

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

describe("Classification preview", () => {
  it.each<[AnswerLabel, AnswerLabel, string]>([
    ["Yes", "Yes", "Do"],
    ["No", "Yes", "Schedule"],
    ["Yes", "No", "Delegate"],
    ["No", "No", "Eliminate"],
  ])(
    "Urgent %s and Important %s previews %s, where the Task is saved",
    async (urgent, important, target) => {
      const { user } = await renderApp();
      const dialog = await openCreation(user, "Plan the launch");

      await answer(user, dialog, "Urgent?", urgent);
      await answer(user, dialog, "Important?", important);

      expect(within(dialog).getByRole("status")).toHaveTextContent(`Goes to ${target}`);

      if (target === "Schedule") {
        await user.type(within(dialog).getByLabelText("Due date"), "2027-03-15");
      }
      if (target === "Delegate") {
        await user.type(within(dialog).getByRole("textbox", { name: "Delegated to" }), "Ann");
      }
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      expect(await within(quadrant(target)).findByText("Plan the launch")).toBeVisible();
      expect(inboxTaskTitles()).toEqual([]);
    },
  );

  it("says the Task stays in the Inbox while either answer is Skip, and saves it there", async () => {
    const { user } = await renderApp();
    const dialog = await openCreation(user, "Think it over");
    const preview = within(dialog).getByRole("status");
    const stays = "Stays in the Inbox. Answer both to classify.";
    expect(preview).toHaveTextContent(stays);

    await answer(user, dialog, "Urgent?", "Yes");
    expect(preview).toHaveTextContent(stays);

    await answer(user, dialog, "Important?", "Yes");
    await answer(user, dialog, "Urgent?", "Skip");
    expect(preview).toHaveTextContent(stays);

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(inbox()).findByText("Think it over")).toBeVisible();
  });

  it("updates the same polite status region as the answers change", async () => {
    const { user } = await renderApp();
    const dialog = await openCreation(user, "Plan the launch");
    const preview = within(dialog).getByRole("status");
    expect(preview).toHaveAttribute("aria-live", "polite");

    await answer(user, dialog, "Urgent?", "Yes");
    await answer(user, dialog, "Important?", "Yes");
    expect(preview).toHaveTextContent("Goes to Do");

    await answer(user, dialog, "Urgent?", "No");
    // The same node stays mounted, so screen readers announce the change.
    expect(within(dialog).getByRole("status")).toBe(preview);
    expect(preview).toHaveTextContent("Goes to Schedule");
  });

  it("is translated", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    const { user } = await renderApp();
    await user.type(screen.getByRole("textbox", { name: "Adicionar uma tarefa" }), "Plano{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Nova tarefa" });
    const preview = within(dialog).getByRole("status");
    expect(preview).toHaveTextContent(
      "Fica na Caixa de entrada. Responda às duas para classificar.",
    );

    await user.click(
      within(within(dialog).getByRole("radiogroup", { name: "Urgente?" })).getByRole("radio", {
        name: "Não",
      }),
    );
    await user.click(
      within(within(dialog).getByRole("radiogroup", { name: "Importante?" })).getByRole("radio", {
        name: "Sim",
      }),
    );
    expect(preview).toHaveTextContent("Vai para Agendar");
  });
});

/**
 * Moves a Task with the keyboard: focus it, Space to pick it up, the given keys
 * (e.g. "[ArrowDown]"), then Space to drop. Arrows follow the layout on screen,
 * the desktop one unless a test installs another: Left and Right go to the list
 * beside it, and Up and Down move one place, then into the list above or below.
 */
async function dragWithKeyboard(user: UserEvent, title: string, keys: string) {
  screen.getByRole("button", { name: title }).focus();
  await user.keyboard(`[Space]${keys}[Space]`);
  // dnd-kit hands focus back to the dragged card on the next frame. Wait for it, so it
  // can't steal focus from a prompt the drop opened while a test is typing into it.
  await new Promise((resolve) => requestAnimationFrame(resolve));
}

describe("Drag and drop with the keyboard", () => {
  it("moves a Task from the Inbox into a Quadrant", async () => {
    const { user } = await renderApp();
    await addTask(user, "Write report");

    await dragWithKeyboard(user, "Write report", "[ArrowRight]");

    expect(await within(quadrant("Do")).findByText("Write report")).toBeVisible();
    expect(inboxTaskTitles()).toEqual([]);
  });

  it("moves a Task between Quadrants and back to the Inbox, and keeps it there after a reload", async () => {
    const first = await renderApp();
    await addTask(first.user, "Book flights", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Do")).findByText("Book flights");

    await dragWithKeyboard(first.user, "Book flights", "[ArrowDown]");
    await answerDelegatePrompt(first.user, "Ann");
    expect(await within(quadrant("Delegate")).findByText("Book flights")).toBeVisible();
    expect(taskTitles(quadrant("Do"))).toEqual([]);

    await dragWithKeyboard(first.user, "Book flights", "[ArrowLeft]");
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

    await dragWithKeyboard(user, "Call the plumber", "[ArrowRight][ArrowDown]");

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
    await user.keyboard("[Space][ArrowRight]");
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
    await user.keyboard("[ArrowRight][ArrowDown]");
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

describe("Arrow keys follow the on-screen layout", () => {
  /** What the drag announcements say now: where the lifted Task would land. */
  const announced = () => screen.getByRole("status");

  /**
   * Cancels the drag of `title` with Esc and waits until it is over, focus included:
   * dnd-kit hands focus back to the card a frame later, and would steal it back from
   * the next card a test focuses.
   */
  async function cancelDrag(user: UserEvent, title: string) {
    await user.keyboard("[Escape]");
    await waitFor(() => expect(announced()).toHaveTextContent(/was cancelled/));
    await waitFor(() => expect(screen.getByRole("button", { name: title })).toHaveFocus());
  }

  it("moves between the Inbox column and the 2×2 Matrix in the direction of the arrow", async () => {
    const { user } = await renderApp();
    await addTask(user, "Book flights");
    await within(inbox()).findByText("Book flights");

    screen.getByRole("button", { name: "Book flights" }).focus();
    await user.keyboard("[Space][ArrowRight]");
    expect(announced()).toHaveTextContent("Book flights moved to position 1 of 1 in Do.");
    await user.keyboard("[ArrowRight]");
    expect(announced()).toHaveTextContent("Book flights moved to Schedule.");
    // Nothing is to the right of Schedule.
    await user.keyboard("[ArrowRight]");
    expect(announced()).toHaveTextContent("Book flights moved to Schedule.");
    await user.keyboard("[ArrowLeft][ArrowDown]");
    expect(announced()).toHaveTextContent("Book flights moved to position 1 of 1 in Delegate.");
    await user.keyboard("[ArrowLeft]");
    expect(announced()).toHaveTextContent("Book flights moved to position 1 of 1 in Inbox.");
    await user.keyboard("[ArrowRight][ArrowDown][ArrowRight]");
    expect(announced()).toHaveTextContent("Book flights moved to position 1 of 1 in Eliminate.");
    await user.keyboard("[Space]");

    expect(await within(quadrant("Eliminate")).findByText("Book flights")).toBeVisible();
    expect(inboxTaskTitles()).toEqual([]);
  });

  it("goes nowhere when Right is pressed in Schedule", async () => {
    const { user } = await renderApp();
    await addTask(user, "Dentist", { urgent: "No", important: "Yes", dueDate: "2027-03-15" });
    await within(quadrant("Schedule")).findByText("Dentist");

    await dragWithKeyboard(user, "Dentist", "[ArrowRight]");

    expect(announced()).toHaveTextContent("Dentist dropped at position 1 of 1 in Schedule.");
    expect(taskTitles(quadrant("Schedule"))).toEqual(["Dentist"]);
  });

  it("keeps the position across lists, clamped to the end of a shorter list", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    // Not Schedule: it places a Task by its due date, wherever it arrives.
    for (const title of ["Plan C", "Plan B", "Plan A"]) {
      await addTask(user, title, { urgent: "No", important: "No" });
    }
    for (const title of ["Third", "Second", "First"]) {
      await addTask(user, title, { urgent: "Yes", important: "No", delegatedTo: "Ann" });
    }
    await within(quadrant("Delegate")).findByText("First");

    // Second of three in Delegate lands second among the three in Eliminate.
    screen.getByRole("button", { name: "Second" }).focus();
    await user.keyboard("[Space][ArrowRight]");
    expect(announced()).toHaveTextContent("Second moved to position 2 of 4 in Eliminate.");
    await cancelDrag(user, "Second");

    // Third of three lands at the end of the one-Task Inbox.
    await dragWithKeyboard(user, "Third", "[ArrowLeft]");
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["Water the plants", "Third"]));
    expect(taskTitles(quadrant("Delegate"))).toEqual(["First", "Second"]);
  });

  it("leaves Do at its foot for the start of Delegate, and goes nowhere below or above the Inbox column", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Fix the leak", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Call Ann", { urgent: "Yes", important: "No", delegatedTo: "Ann" });
    await within(quadrant("Delegate")).findByText("Call Ann");

    screen.getByRole("button", { name: "Fix the leak" }).focus();
    await user.keyboard("[Space][ArrowDown]");
    expect(announced()).toHaveTextContent("Fix the leak moved to position 2 of 2 in Do.");
    await user.keyboard("[ArrowDown]");
    expect(announced()).toHaveTextContent("Fix the leak moved to position 1 of 2 in Delegate.");
    await cancelDrag(user, "Fix the leak");

    screen.getByRole("button", { name: "Water the plants" }).focus();
    await user.keyboard("[Space][ArrowDown][ArrowUp]");
    expect(announced()).toHaveTextContent("Picked up Water the plants, position 1 of 1 in Inbox.");
    await cancelDrag(user, "Water the plants");
  });

  it("walks down from a full-width Inbox into the Matrix below it", async () => {
    installLayout("tablet");
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    await within(inbox()).findByText("Water the plants");

    screen.getByRole("button", { name: "Water the plants" }).focus();
    await user.keyboard("[Space][ArrowRight]");
    expect(announced()).toHaveTextContent("Picked up Water the plants, position 1 of 1 in Inbox.");
    await user.keyboard("[ArrowDown]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 1 of 1 in Do.");
    await user.keyboard("[ArrowRight]");
    expect(announced()).toHaveTextContent("Water the plants moved to Schedule.");
    await user.keyboard("[ArrowUp]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 1 of 1 in Inbox.");
    await cancelDrag(user, "Water the plants");
  });

  it("walks the stacked lists top to bottom with Up and Down, and ignores Left and Right", async () => {
    installLayout("stacked");
    const { user } = await renderApp();
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Water the plants");
    await within(inbox()).findByText("Water the plants");

    screen.getByRole("button", { name: "Water the plants" }).focus();
    await user.keyboard("[Space][ArrowDown]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 1 of 2 in Do.");
    await user.keyboard("[ArrowRight][ArrowLeft]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 1 of 2 in Do.");
    await user.keyboard("[ArrowDown][ArrowDown]");
    expect(announced()).toHaveTextContent("Water the plants moved to Schedule.");
    await user.keyboard("[ArrowDown]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 1 of 1 in Delegate.");
    await user.keyboard("[ArrowDown]");
    expect(announced()).toHaveTextContent(
      "Water the plants moved to position 1 of 1 in Eliminate.",
    );
    // Eliminate is the last list.
    await user.keyboard("[ArrowDown]");
    expect(announced()).toHaveTextContent(
      "Water the plants moved to position 1 of 1 in Eliminate.",
    );
    await user.keyboard("[ArrowUp][ArrowUp][ArrowUp]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 2 of 2 in Do.");
    await user.keyboard("[ArrowUp][ArrowUp]");
    expect(announced()).toHaveTextContent("Water the plants moved to position 1 of 1 in Inbox.");
    await cancelDrag(user, "Water the plants");
  });

  it("explains the arrow keys in the drag instructions", async () => {
    const { user } = await renderApp();
    await addTask(user, "Write report");

    expect(await taskCard("Write report")).toHaveAccessibleDescription(
      /press Up or Down to move it one place, or into the list above or below at either end\. Press Left or Right to move it to the list beside it\./,
    );
  });
});

describe("Keyboard move hint and status", () => {
  /** The "Space to move" hint shown with a Task card focused from the keyboard. */
  const moveHint = () => screen.queryByText("to move");
  /** The strip that shows where a Task moved with the keyboard will land. */
  const moveStatus = () => screen.queryByText(/^Position \d+ of \d+ in /);
  // Cards are focused inside act() where a test then checks the hint: the focus event
  // updates React state, which act() flushes before the next assertion.

  /** Whether an element is hidden from screen readers. */
  const hiddenFromScreenReaders = (element: HTMLElement) =>
    element.closest('[aria-hidden="true"]') !== null;

  it("shows the Space to move hint when a Task card gets keyboard focus, not pointer focus", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    const card = await taskCard("Water the plants");

    // Pressed with the mouse (and held, so the edit dialog doesn't open), it gets focus.
    await user.pointer({ keys: "[MouseLeft>]", target: card });
    expect(card).toHaveFocus();
    expect(moveHint()).not.toBeInTheDocument();
    await user.pointer({ keys: "[/MouseLeft]", target: document.body });
    card.blur();

    await user.click(screen.getByRole("textbox", { name: "Add a task" }));
    await user.tab();
    expect(card).toHaveFocus();
    const hint = moveHint();
    expect(hint).toBeVisible();
    expect(hint).toHaveTextContent("Space to move");
    expect(hiddenFromScreenReaders(hint as HTMLElement)).toBe(true);
    expect(card).not.toHaveAccessibleDescription(/Space to move/);
    expect(card).toHaveAccessibleName("Water the plants");

    await user.tab();
    expect(card).not.toHaveFocus();
    expect(moveHint()).not.toBeInTheDocument();

    // A touch that scrolls the page instead presses the card without focusing it.
    fireEvent.pointerDown(card, { pointerType: "touch" });
    fireEvent.pointerCancel(card, { pointerType: "touch" });
    await user.tab({ shift: true });
    expect(card).toHaveFocus();
    expect(moveHint()).toBeVisible();
  });

  it("shows where a Task moved with the keyboard will land, and hides it on drop", async () => {
    const { user } = await renderApp();
    await addTask(user, "Pay rent", { urgent: "Yes", important: "Yes" });
    await addTask(user, "Water the plants");
    await within(inbox()).findByText("Water the plants");
    expect(moveStatus()).not.toBeInTheDocument();

    act(() => screen.getByRole("button", { name: "Water the plants" }).focus());
    expect(moveHint()).toBeVisible();
    await user.keyboard("[Space]");
    expect(moveStatus()).toHaveTextContent("Position 1 of 1 in Inbox");
    // The strip takes over from the hint while moving.
    expect(moveHint()).not.toBeInTheDocument();
    const strip = moveStatus()?.parentElement as HTMLElement;
    for (const key of ["Up", "Down", "Left", "Right", "Space", "Enter", "Esc"]) {
      expect(within(strip).getByText(key)).toBeVisible();
    }
    // Screen readers already hear the announcements; the strip isn't read again.
    expect(hiddenFromScreenReaders(strip)).toBe(true);
    expect(screen.getAllByRole("status")).toHaveLength(1);

    await user.keyboard("[ArrowRight]");
    expect(moveStatus()).toHaveTextContent("Position 1 of 2 in Do");
    await user.keyboard("[ArrowDown]");
    expect(moveStatus()).toHaveTextContent("Position 2 of 2 in Do");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Water the plants moved to position 2 of 2 in Do.",
    );

    await user.keyboard("[Space]");
    expect(moveStatus()).not.toBeInTheDocument();
    expect(await within(quadrant("Do")).findByText("Water the plants")).toBeVisible();
  });

  it("hides where a Task will land when the move is cancelled", async () => {
    const { user } = await renderApp();
    await addTask(user, "Second");
    await addTask(user, "First");
    await within(inbox()).findByText("First");

    screen.getByRole("button", { name: "First" }).focus();
    await user.keyboard("[Space][ArrowDown]");
    expect(moveStatus()).toHaveTextContent("Position 2 of 2 in Inbox");
    await user.keyboard("[Escape]");

    expect(moveStatus()).not.toBeInTheDocument();
    await waitFor(() => expect(inboxTaskTitles()).toEqual(["First", "Second"]));
  });

  it("doesn't show where a Task will land while it is dragged with the mouse", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    const card = await taskCard("Water the plants");

    await user.pointer([
      { keys: "[MouseLeft>]", target: card, coords: { x: 10, y: 10 } },
      { target: card, coords: { x: 60, y: 60 } },
    ]);
    expect(screen.getByRole("status")).toHaveTextContent(/Picked up Water the plants/);
    expect(moveStatus()).not.toBeInTheDocument();
    await user.pointer({ keys: "[/MouseLeft]", target: card, coords: { x: 60, y: 60 } });
  });

  it("shows where a Task will land in the selected language", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    await within(inbox()).findByText("Water the plants");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Português (Brasil)",
    );
    const card = await screen.findByRole("button", { name: "Water the plants" });

    act(() => card.focus());
    expect(screen.getByText("para mover")).toHaveTextContent("Espaço para mover");
    await user.keyboard("[Space]");
    expect(screen.getByText(/^Posição 1 de 1 na lista /)).toHaveTextContent(
      "Posição 1 de 1 na lista Caixa de entrada",
    );
    await user.keyboard("[Escape]");
  });
});

/** Fills the "Delegated to" prompt a drop into Delegate opens, and confirms the move. */
async function answerDelegatePrompt(user: UserEvent, name: string) {
  const prompt = await screen.findByRole("dialog", { name: "Who is it delegated to?" });
  const field = within(prompt).getByRole("textbox", { name: "Delegated to" });
  await waitForOpeningFocus(field);
  await user.clear(field);
  await user.type(field, name);
  await user.click(within(prompt).getByRole("button", { name: "Move" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

describe("Quadrant entry rules when dropping", () => {
  it("asks for a due date when a Task without one is dropped into Schedule, and Cancel puts it back", async () => {
    const { user } = await renderApp();
    await addTask(user, "Plan the offsite");
    await within(inbox()).findByText("Plan the offsite");

    await dragWithKeyboard(user, "Plan the offsite", "[ArrowRight][ArrowRight]");
    let prompt = await screen.findByRole("dialog", { name: "When is it due?" });
    await user.click(within(prompt).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(inboxTaskTitles()).toEqual(["Plan the offsite"]);
    expect(taskTitles(quadrant("Schedule"))).toEqual([]);

    await dragWithKeyboard(user, "Plan the offsite", "[ArrowRight][ArrowRight]");
    prompt = await screen.findByRole("dialog", { name: "When is it due?" });
    await user.click(within(prompt).getByRole("button", { name: "Move" }));
    expect(within(prompt).getByRole("alert")).toHaveTextContent("Scheduled tasks need a due date.");
    await user.type(within(prompt).getByLabelText("Due date"), "2027-03-15");
    await user.click(within(prompt).getByRole("button", { name: "Move" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(taskTitles(quadrant("Schedule"))).toEqual(["Plan the offsite"]);
    expect(await taskCard("Plan the offsite")).toHaveAccessibleDescription(/Due Mar 15/);
    expect(inboxTaskTitles()).toEqual([]);
  });

  it("hands focus back to the moved Task's card on Cancel and on Move", async () => {
    const { user } = await renderApp();
    await addTask(user, "Plan the offsite");
    await within(inbox()).findByText("Plan the offsite");

    await dragWithKeyboard(user, "Plan the offsite", "[ArrowRight][ArrowRight]");
    let prompt = await screen.findByRole("dialog", { name: "When is it due?" });
    await user.click(within(prompt).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(within(inbox()).getByRole("button", { name: "Plan the offsite" })).toHaveFocus(),
    );

    await dragWithKeyboard(user, "Plan the offsite", "[ArrowRight][ArrowRight]");
    prompt = await screen.findByRole("dialog", { name: "When is it due?" });
    await waitForOpeningFocus(within(prompt).getByLabelText("Due date"));
    await user.type(within(prompt).getByLabelText("Due date"), "2027-03-15");
    await user.click(within(prompt).getByRole("button", { name: "Move" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        within(quadrant("Schedule")).getByRole("button", { name: "Plan the offsite" }),
      ).toHaveFocus(),
    );
  });

  it("moves a Task that has a due date into Schedule without asking", async () => {
    const { user } = await renderApp();
    await addTask(user, "Dentist", { dueDate: "2027-03-15" });
    await within(inbox()).findByText("Dentist");

    await dragWithKeyboard(user, "Dentist", "[ArrowRight][ArrowRight]");

    await waitFor(() => expect(taskTitles(quadrant("Schedule"))).toEqual(["Dentist"]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks who a Task dropped into Delegate goes to, requires it, and Cancel puts it back", async () => {
    const { user } = await renderApp();
    await addTask(user, "Book the venue", { urgent: "Yes", important: "Yes" });
    await within(quadrant("Do")).findByText("Book the venue");

    await dragWithKeyboard(user, "Book the venue", "[ArrowDown]");
    let prompt = await screen.findByRole("dialog", { name: "Who is it delegated to?" });
    expect(within(prompt).getByRole("textbox", { name: "Delegated to" })).toHaveValue("");
    await user.click(within(prompt).getByRole("button", { name: "Move" }));
    expect(within(prompt).getByRole("alert")).toHaveTextContent(
      "Enter who the task is delegated to.",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(taskTitles(quadrant("Do"))).toEqual(["Book the venue"]);
    expect(taskTitles(quadrant("Delegate"))).toEqual([]);

    await dragWithKeyboard(user, "Book the venue", "[ArrowDown]");
    prompt = await screen.findByRole("dialog", { name: "Who is it delegated to?" });
    await answerDelegatePrompt(user, "Ann");
    expect(await within(quadrant("Delegate")).findByText("Ann")).toBeVisible();
    expect(taskTitles(quadrant("Delegate"))).toEqual(["Book the venue"]);
  });

  it('keeps "Delegated to" hidden after leaving Delegate, and pre-fills it on the way back', async () => {
    const first = await renderApp();
    await addTask(first.user, "Book the venue", {
      urgent: "Yes",
      important: "No",
      delegatedTo: "Ann",
    });
    await within(quadrant("Delegate")).findByText("Ann");

    await dragWithKeyboard(first.user, "Book the venue", "[ArrowUp]");
    await waitFor(() => expect(taskTitles(quadrant("Do"))).toEqual(["Book the venue"]));
    expect(screen.queryByText("Ann")).not.toBeInTheDocument();
    expect(await taskCard("Book the venue")).not.toHaveAccessibleDescription(/Delegated/);
    first.unmount();

    const second = await renderApp();
    await within(quadrant("Do")).findByText("Book the venue");
    await dragWithKeyboard(second.user, "Book the venue", "[ArrowDown]");
    const prompt = await screen.findByRole("dialog", { name: "Who is it delegated to?" });
    expect(within(prompt).getByRole("textbox", { name: "Delegated to" })).toHaveValue("Ann");
    await second.user.click(within(prompt).getByRole("button", { name: "Move" }));
    expect(await within(quadrant("Delegate")).findByText("Ann")).toBeVisible();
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

describe("How to use", () => {
  function helpButton() {
    return screen.getByRole("button", { name: "How to use" });
  }

  it("opens from the header's help button and explains mouse, touch and keyboard", async () => {
    const { user } = await renderApp();

    await user.click(helpButton());

    const dialog = await screen.findByRole("dialog", { name: "How to use" });
    for (const section of ["Mouse", "Touch", "Keyboard"]) {
      expect(within(dialog).getByRole("heading", { name: section })).toBeVisible();
    }
    expect(dialog).toHaveTextContent(/drag a task between the Inbox and the Quadrants/i);
    expect(dialog).toHaveTextContent(/press and hold a task to pick it up/i);
    expect(dialog).toHaveTextContent(/a quick swipe scrolls/i);
    expect(dialog).toHaveTextContent(/Pick up the task/);
    expect(dialog).toHaveTextContent(
      /Move it one place, or into the list above or below at either end/,
    );
    expect(dialog).toHaveTextContent(/Move it to the list beside it/);
    expect(dialog).toHaveTextContent(/Cancel the move/);
    expect(dialog).toHaveTextContent(/In the quick-add field, open the New task dialog/);
    expect(dialog).toHaveTextContent(
      "Schedule lists its tasks by due date, nearest first, so they can't be reordered there.",
    );
    // Keys are shown as key caps.
    for (const key of ["Tab", "Space", "Up", "Down", "Left", "Right", "Enter", "Esc"]) {
      expect(within(dialog).getAllByText(key, { selector: "kbd" }).length).toBeGreaterThan(0);
    }
  });

  it("opens with ?, and hands focus back to where it was when closed with Esc", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    const card = await taskCard("Water the plants");
    card.focus();

    await user.keyboard("?");
    const dialog = await screen.findByRole("dialog", { name: "How to use" });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard("[Escape]");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(card).toHaveFocus());
  });

  it("hands focus back to the help button when closed with its close button", async () => {
    const { user } = await renderApp();

    await user.click(helpButton());
    const dialog = await screen.findByRole("dialog", { name: "How to use" });
    await user.click(within(dialog).getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(helpButton()).toHaveFocus());
  });

  it("ignores ? while typing in the quick-add field or inside the creation dialog", async () => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });

    await user.type(field, "Why?");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(field).toHaveValue("Why?");

    await user.keyboard("{Enter}");
    const creation = await screen.findByRole("dialog", { name: "New task" });
    // Focus on a control inside the dialog that isn't a text field.
    await answer(user, creation, "Urgent?", "Yes");
    await user.keyboard("?");
    expect(screen.getAllByRole("dialog")).toEqual([creation]);
  });

  it("opens with ? from a Task's checkbox, which isn't a text field", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    completeToggle("Water the plants").focus();

    await user.keyboard("?");
    expect(await screen.findByRole("dialog", { name: "How to use" })).toBeVisible();
  });

  it("ignores ? while a Task is being moved with the keyboard", async () => {
    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    const card = await taskCard("Water the plants");
    card.focus();

    await user.keyboard("[Space]");
    await user.keyboard("?");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.keyboard("[Escape]");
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

describe("Language", () => {
  const html = document.documentElement;

  afterEach(() => {
    vi.useRealTimers();
  });

  function languageSelect(name: "Language" | "Idioma" | "Lingua") {
    return screen.getByRole("combobox", { name });
  }

  it("switches every visible string and date to Portuguese at once, and remembers it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-01T09:00:00"));
    const first = await renderApp();
    await addTask(first.user, "Renew passport", { dueDate: "2027-03-15" });
    expect(html).toHaveAttribute("lang", "en");

    await first.user.selectOptions(languageSelect("Language"), "Português (Brasil)");

    expect(screen.getByRole("heading", { level: 1, name: "Matriz de Eisenhower" })).toBeVisible();
    expect(screen.getByText("Foque no que importa.")).toBeVisible();
    expect(screen.getByText("Salvo apenas neste navegador · Funciona offline.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Adicionar uma tarefa" })).toBeVisible();
    const matrix = screen.getByRole("region", { name: "Matriz" });
    for (const name of ["Fazer", "Agendar", "Delegar", "Eliminar"]) {
      expect(within(matrix).getByRole("region", { name })).toBeVisible();
    }
    expect(within(matrix).getAllByText("Solte tarefas aqui")).toHaveLength(4);
    const card = screen.getByRole("button", { name: "Renew passport" });
    expect(within(card).getByText("15 de mar.")).toBeVisible();
    expect(card).toHaveAccessibleDescription(/Vence em 15 de mar\./);
    expect(screen.getByRole("button", { name: "Limpar concluídas" })).toBeVisible();
    expect(html).toHaveAttribute("lang", "pt-BR");
    expect(document.title).toBe("Matriz de Eisenhower");
    // The selector keeps focus, so the switch doesn't strand keyboard users.
    expect(languageSelect("Idioma")).toHaveFocus();
    first.unmount();

    const second = await renderApp();
    expect(screen.getByRole("heading", { level: 1, name: "Matriz de Eisenhower" })).toBeVisible();
    expect(html).toHaveAttribute("lang", "pt-BR");

    await second.user.selectOptions(languageSelect("Idioma"), "English");
    expect(screen.getByRole("heading", { level: 1, name: "Eisenhower Matrix" })).toBeVisible();
    expect(
      within(screen.getByRole("button", { name: "Renew passport" })).getByText("Mar 15"),
    ).toBeVisible();
    expect(html).toHaveAttribute("lang", "en");
  });

  it("switches every visible string and date to Italian at once, and remembers it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-01T09:00:00"));
    const first = await renderApp();
    await addTask(first.user, "Renew passport", { dueDate: "2027-03-15" });

    await first.user.selectOptions(languageSelect("Language"), "Italiano");

    expect(screen.getByRole("heading", { level: 1, name: "Matrice di Eisenhower" })).toBeVisible();
    expect(screen.getByText("Concentrati su ciò che conta.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Aggiungi un'attività" })).toBeVisible();
    const matrix = screen.getByRole("region", { name: "Matrice" });
    for (const name of ["Fai", "Pianifica", "Delega", "Elimina"]) {
      expect(within(matrix).getByRole("region", { name })).toBeVisible();
    }
    expect(within(matrix).getAllByText("Trascina qui le attività")).toHaveLength(4);
    const card = screen.getByRole("button", { name: "Renew passport" });
    expect(within(card).getByText("15 mar")).toBeVisible();
    expect(card).toHaveAccessibleDescription(/Scade il 15 mar/);
    expect(screen.getByRole("button", { name: "Rimuovi completate" })).toBeVisible();
    expect(html).toHaveAttribute("lang", "it");
    expect(document.title).toBe("Matrice di Eisenhower");
    expect(languageSelect("Lingua")).toHaveFocus();
    first.unmount();

    await renderApp();
    expect(screen.getByRole("heading", { level: 1, name: "Matrice di Eisenhower" })).toBeVisible();
    expect(languageSelect("Lingua")).toHaveValue("it");
    expect(html).toHaveAttribute("lang", "it");
  });

  it("opens in Portuguese on a first visit from a Portuguese browser", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    await renderApp();

    expect(screen.getByRole("heading", { level: 1, name: "Matriz de Eisenhower" })).toBeVisible();
    expect(languageSelect("Idioma")).toHaveValue("pt-BR");
    expect(html).toHaveAttribute("lang", "pt-BR");
  });

  it("opens in Italian on a first visit from an Italian browser", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("it-IT");
    await renderApp();

    expect(screen.getByRole("heading", { level: 1, name: "Matrice di Eisenhower" })).toBeVisible();
    expect(languageSelect("Lingua")).toHaveValue("it");
    expect(html).toHaveAttribute("lang", "it");
  });

  it("opens in English on a first visit from any other browser language", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
    await renderApp();

    expect(screen.getByRole("heading", { level: 1, name: "Eisenhower Matrix" })).toBeVisible();
    expect(languageSelect("Language")).toHaveValue("en");
    expect(html).toHaveAttribute("lang", "en");
  });

  it("keeps an explicit choice over the browser language", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    const first = await renderApp();
    await first.user.selectOptions(languageSelect("Idioma"), "English");
    first.unmount();

    await renderApp();
    expect(screen.getByRole("heading", { level: 1, name: "Eisenhower Matrix" })).toBeVisible();
  });

  it("announces drags in the stored language, not the browser's", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    const first = await renderApp();
    await first.user.selectOptions(languageSelect("Idioma"), "English");
    first.unmount();

    const { user } = await renderApp();
    await addTask(user, "Water the plants");
    const card = await taskCard("Water the plants");
    card.focus();
    await user.keyboard("[Space]");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Picked up Water the plants, position 1 of 1 in Inbox.",
    );
    await user.keyboard("[Escape]");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Moving Water the plants was cancelled. It is back in Inbox.",
    );
  });

  it("shows the How to use dialog in Portuguese", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    const { user } = await renderApp();

    await user.click(screen.getByRole("button", { name: "Como usar" }));

    const dialog = await screen.findByRole("dialog", { name: "Como usar" });
    for (const section of ["Mouse", "Toque", "Teclado"]) {
      expect(within(dialog).getByRole("heading", { name: section })).toBeVisible();
    }
    expect(dialog).toHaveTextContent(/Toque e segure uma tarefa para pegá-la/);
    expect(dialog).toHaveTextContent(/No campo Adicionar uma tarefa, abra a janela Nova tarefa/);
    expect(within(dialog).getAllByText("Espaço", { selector: "kbd" }).length).toBeGreaterThan(0);
    expect(within(dialog).getByRole("button", { name: "Fechar" })).toBeVisible();
  });

  it("announces drags in Portuguese", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    const { user } = await renderApp();
    await user.type(screen.getByRole("textbox", { name: "Adicionar uma tarefa" }), "Regar{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Nova tarefa" });
    await user.click(within(dialog).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const card = await taskCard("Regar");
    expect(card).toHaveAccessibleDescription(/Para pegar uma tarefa, pressione Espaço/);
    expect(card).toHaveAccessibleDescription(
      /para a lista acima ou abaixo quando chegar ao início ou ao fim\. Pressione Esquerda ou Direita para passar para a lista ao lado\./,
    );
    card.focus();
    await user.keyboard("[Space]");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Você pegou Regar, posição 1 de 1 na lista Caixa de entrada.",
    );
    await user.keyboard("[Escape]");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Movimentação de Regar cancelada. A tarefa voltou para a lista Caixa de entrada.",
    );
  });

  it("announces drags in Italian", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("it-IT");
    const { user } = await renderApp();
    await user.type(
      screen.getByRole("textbox", { name: "Aggiungi un'attività" }),
      "Annaffia{Enter}",
    );
    const dialog = await screen.findByRole("dialog", { name: "Nuova attività" });
    await user.click(within(dialog).getByRole("button", { name: "Salva" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const card = await taskCard("Annaffia");
    expect(card).toHaveAccessibleDescription(/Per prendere un'attività, premi Spazio/);
    card.focus();
    await user.keyboard("[Space]");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Hai preso Annaffia, posizione 1 di 1 nell'elenco In arrivo.",
    );
    await user.keyboard("[Escape]");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Spostamento di Annaffia annullato. L'attività è tornata nell'elenco In arrivo.",
    );
  });
});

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

describe("GitHub link", () => {
  const REPO_URL = "https://github.com/jenicarvalho/eisenhower-matrix";

  it("links to the project's repository from the footer, in a new tab", async () => {
    await renderApp();

    const link = within(screen.getByRole("contentinfo")).getByRole("link", {
      name: "See this project on GitHub",
    });
    expect(link).toHaveAttribute("href", REPO_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("translates the link with the language", async () => {
    const { user } = await renderApp();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Português (Brasil)",
    );

    expect(
      await screen.findByRole("link", { name: "Veja este projeto no GitHub" }),
    ).toHaveAttribute("href", REPO_URL);
  });
});

describe("Storage notice and Install", () => {
  /**
   * The browser offering installation, a system boundary. Shaped like Chromium's
   * BeforeInstallPromptEvent: a cancelable event whose prompt() shows the install dialog.
   */
  function offerInstall(outcome: "accepted" | "dismissed" = "accepted") {
    const choice = Promise.resolve({ outcome, platform: "web" });
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      platforms: ["web"],
      userChoice: choice,
      prompt: vi.fn(() => choice),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    return event;
  }

  function installButton(name: "Install app" | "Instalar app" = "Install app") {
    return screen.queryByRole("button", { name });
  }

  function findInstallButton(name: "Install app" | "Instalar app" = "Install app") {
    return screen.findByRole("button", { name });
  }

  it("says Tasks are saved only in this browser and work offline", async () => {
    await renderApp();

    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "Saved only in this browser · Works offline.",
    );
  });

  it("offers Install only once the browser does, and shows the browser's prompt on click", async () => {
    const { user } = await renderApp();
    expect(installButton()).not.toBeInTheDocument();

    const event = offerInstall();
    expect(event.defaultPrevented).toBe(true);
    await user.click(await findInstallButton());

    expect(event.prompt).toHaveBeenCalledOnce();
  });

  it("removes Install once the app is installed, even from the browser's own menu", async () => {
    await renderApp();
    offerInstall();
    expect(await findInstallButton()).toBeVisible();

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(installButton()).not.toBeInTheDocument();
  });

  it("doesn't offer Install when already running as an installed app", async () => {
    installMatchMedia({ dark: false, standalone: true });
    await renderApp();

    offerInstall();

    expect(installButton()).not.toBeInTheDocument();
  });

  it("hides Install after the prompt is dismissed, until the browser offers it again", async () => {
    const { user } = await renderApp();
    offerInstall("dismissed");
    await user.click(await findInstallButton());

    // The browser allows one prompt() per offer.
    await waitFor(() => expect(installButton()).not.toBeInTheDocument());

    const again = offerInstall();
    await user.click(await findInstallButton());
    expect(again.prompt).toHaveBeenCalledOnce();
  });

  it("offers Install even when the browser offered it before the app finished loading", async () => {
    offerInstall();

    await renderApp();

    expect(await findInstallButton()).toBeVisible();
  });

  it("keeps offering Install after the language changes", async () => {
    const { user } = await renderApp();
    offerInstall();
    await findInstallButton();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Português (Brasil)",
    );

    expect(await findInstallButton("Instalar app")).toBeVisible();
  });
});

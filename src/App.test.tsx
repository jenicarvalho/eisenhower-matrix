import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { installMatchMedia, setSystemDark } from "@/test/match-media";
import { renderApp } from "@/test/render-app";

function inbox() {
  return screen.getByRole("region", { name: "Inbox" });
}

function inboxTaskTitles() {
  return within(inbox())
    .queryAllByRole("listitem")
    .map((item) => item.textContent);
}

describe("Inbox quick-add", () => {
  it("creates a Task at the top of the Inbox and keeps the field ready for the next one", async () => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });

    await user.type(field, "Write report{Enter}");
    expect(await within(inbox()).findByText("Write report")).toBeInTheDocument();
    expect(field).toHaveValue("");
    expect(field).toHaveFocus();

    await user.type(field, "Call the bank{Enter}");
    await within(inbox()).findByText("Call the bank");
    expect(inboxTaskTitles()).toEqual(["Call the bank", "Write report"]);
  });

  it("ignores empty and whitespace-only titles", async () => {
    const { user } = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });

    await user.type(field, "{Enter}");
    await user.type(field, "   {Enter}");
    await user.type(field, "Real task{Enter}");

    await within(inbox()).findByText("Real task");
    expect(inboxTaskTitles()).toEqual(["Real task"]);
  });
});

describe("Persistence", () => {
  it("keeps Tasks and their order after the app is unmounted and mounted again", async () => {
    const first = await renderApp();
    const field = screen.getByRole("textbox", { name: "Add a task" });
    await first.user.type(field, "Older{Enter}");
    await first.user.type(field, "Newer{Enter}");
    await within(inbox()).findByText("Newer");
    first.unmount();

    await renderApp();
    await within(inbox()).findByText("Older");
    expect(inboxTaskTitles()).toEqual(["Newer", "Older"]);
  });
});

describe("Layout", () => {
  it("shows the title, the tagline and an empty Matrix with the four Quadrants", async () => {
    await renderApp();

    expect(screen.getByRole("heading", { level: 1, name: "Eisenhower Matrix" })).toBeVisible();
    expect(screen.getByText("Focus on what matters.")).toBeVisible();

    const matrix = screen.getByRole("region", { name: "Matrix" });
    for (const name of ["Do", "Schedule", "Delegate", "Eliminate"]) {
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

it("throwaway: fails on purpose", () => {
  expect(1).toBe(2);
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/App";

export async function renderApp() {
  const user = userEvent.setup();
  const result = render(<App />);
  // The app opens IndexedDB asynchronously; wait until it is interactive.
  // The quick-add is the only textbox at start, whatever the language.
  await screen.findByRole("textbox");
  return { user, ...result };
}

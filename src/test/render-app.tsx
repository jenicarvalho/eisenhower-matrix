import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { App } from "@/App";

export async function renderApp() {
  const user = userEvent.setup();
  // As in main.tsx, so effects that break on StrictMode's double mount fail here too.
  const result = render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  // The app opens IndexedDB asynchronously; wait until it is interactive.
  // The quick-add is the only textbox at start, whatever the language.
  await screen.findByRole("textbox");
  return { user, ...result };
}

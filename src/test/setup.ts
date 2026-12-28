import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach } from "vitest";
import { installLayout } from "./layout";
import { installMatchMedia } from "./match-media";

beforeEach(() => {
  // A fresh in-memory IndexedDB per test; tests that remount share it.
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  document.documentElement.className = "";
  installMatchMedia({ dark: false });
  installLayout("desktop");
});

afterEach(() => {
  cleanup();
  // The browser's install offer lasts the whole page load, which here spans every test.
  // End each test as if the app were installed, so no offer leaks into the next one.
  window.dispatchEvent(new Event("appinstalled"));
});

import { describe, it, expect, beforeEach } from "vitest";
import { initStorage } from "../storage";

if (typeof globalThis.localStorage === "undefined") {
  (globalThis as any).localStorage = (() => {
    let store: Record<string, string> = {};
    return {
      getItem(key: string) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
      setItem(key: string, value: string) { store[key] = String(value); },
      removeItem(key: string) { delete store[key]; },
      clear() { store = {}; },
    };
  })();
}

beforeEach(() => {
  localStorage.clear();
});

describe("Migrations", () => {
  it("applies initial migrations and records them", async () => {
    await initStorage();
    const raw = localStorage.getItem("digimed-demo:migrations");
    expect(raw).not.toBeNull();
    const arr = JSON.parse(raw || "[]");
    expect(arr.length).toBeGreaterThanOrEqual(1);
  });
});

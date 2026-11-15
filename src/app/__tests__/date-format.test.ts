import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "../date-format";

describe("date formatting", () => {
  it("formats ISO dates consistently as DD.MM.YYYY", () => {
    expect(formatDate("2026-10-21")).toBe("21.10.2026");
    expect(formatDate("2026-10-21T08:30:00+02:00")).toBe("21.10.2026");
  });

  it("includes a consistently formatted date in timestamps", () => {
    expect(formatDateTime("2026-10-21T08:30:00+02:00")).toMatch(/^21\.10\.2026, \d{2}:\d{2}$/);
  });
});

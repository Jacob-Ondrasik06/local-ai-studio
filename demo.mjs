import { attachmentContext } from "./context.mjs";

export function document(id, pages) {
  return {
    id,
    name: id + ".pdf",
    kind: "pdf",
    pageCount: pages.length,
    lineCount: pages.flat().length,
    pages: pages.map((rows, i) => ({
      number: i + 1,
      lines: rows.map((text, j) => ({ id: i + 1 + "-" + (j + 1), text })),
    })),
  };
}
export const docs = new Map([
  [
    "checklist",
    document("checklist", [
      ["Pack the sensor and mount.", "Log battery voltage before the trial."],
      ["Pause the trial if the blue indicator flashes."],
    ]),
  ],
  [
    "log",
    document("log", [
      ["09:30 — Blue indicator flashed.", "09:31 — Operator paused the trial."],
    ]),
  ],
]);

export function inspect(query = "Why was the trial paused?") {
  return attachmentContext(
    docs,
    { messages: [] },
    { provider: "local", attachmentIds: [...docs.keys()], text: query },
  );
}

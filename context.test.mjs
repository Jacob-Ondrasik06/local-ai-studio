import test from "node:test";
import assert from "node:assert/strict";
import { attachmentContext } from "./context.mjs";
import { eligibleFailure } from "./handoff.mjs";
import { docs, document, inspect } from "./demo.mjs";
const thread = { messages: [] };
test("each label maps to the page and line the user can inspect", () => {
  const r = inspect();
  assert.equal(r.coverage.included, 5);
  assert.deepEqual(
    r.sources.map((s) => [s.label, s.attachmentId, s.page, s.sourceId]),
    [
      ["S1", "checklist", 1, "1-1"],
      ["S2", "checklist", 1, "1-2"],
      ["S3", "checklist", 2, "2-1"],
      ["S4", "log", 1, "1-1"],
      ["S5", "log", 1, "1-2"],
    ],
  );
});
test("a follow-up resolves a stable label without reattaching the file", () => {
  const first = inspect();
  const next = attachmentContext(
    docs,
    { messages: [{ role: "assistant", sources: first.sources }] },
    { provider: "local", text: "Explain S4" },
  );
  assert.deepEqual(
    next.sources.map((s) => s.label),
    ["S4", "S5"],
  );
});
test("a large file leaves space for a second file and a late hit", () => {
  const large = document("big", [
    Array(200).fill("setup ".repeat(100)).concat(["needle found"]),
  ]);
  const map = new Map([...docs, ["big", large]]);
  const r = attachmentContext(map, thread, {
    provider: "local",
    attachmentIds: ["big", "log"],
    text: "needle",
  });
  assert.ok(r.coverage.included < r.coverage.total);
  assert.match(r.prompt, /needle found/);
  assert.ok(r.sources.some((s) => s.attachmentId === "log"));
});
test("empty text, bad IDs and duplicate attachments produce errors", () => {
  for (const ids of [["log", "log"], ["bad"], ["blank"]]) {
    assert.throws(() =>
      attachmentContext(
        new Map([...docs, ["blank", document("blank", [[]])]]),
        thread,
        { provider: "local", attachmentIds: ids },
      ),
    );
  }
});
test("local attachments cannot be forwarded to a hosted provider", () => {
  assert.throws(
    () =>
      attachmentContext(docs, thread, {
        provider: "claude",
        attachmentIds: ["log"],
      }),
    /local/,
  );
});
test("only an eligible technical failure before output can create a brief", () => {
  assert.ok(eligibleFailure("codex", "RATE_LIMIT", ""));
  assert.equal(eligibleFailure("claude", "RATE_LIMIT", "partial reply"), false);
  assert.equal(eligibleFailure("codex", "ACCESS_DENIED", ""), false);
  assert.equal(eligibleFailure("local", "PROVIDER_UNAVAILABLE", ""), false);
});

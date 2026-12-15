// Only provider adapters can supply these transport/setup codes. An assistant's
// answer (including a refusal), an approval decision, or a partial reply is final.
const technicalFailures = new Set([
  "PROVIDER_UNAVAILABLE",
  "RATE_LIMIT",
  "MISSING_CREDENTIAL",
]);

function eligibleFailure(provider, code, partial) {
  return (
    (provider === "codex" || provider === "claude") &&
    technicalFailures.has(code) &&
    !partial
  );
}

function handoffText(task, facts = "", output = "") {
  return [
    "Return the requested deliverable in the requested format. Use the supplied facts. Preserve constraints such as “draft only.” Leave unspecified owners, dates and dependencies out. Ask for missing information only when the task requires it.",
    "## Task\n" + task,
    facts && "## Relevant information\n" + facts,
    output && "## Requested result\n" + output,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export { eligibleFailure, handoffText };

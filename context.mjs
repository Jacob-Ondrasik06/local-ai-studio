const commonWords = new Set(
  "are can could the their them these they this those what when where which with would you your from please include give show".split(
    " ",
  ),
);

function excerpt(text, limit, words) {
  if (text.length <= limit) return text;
  const lower = text.toLowerCase();
  const hit =
    [...words]
      .map((word) => lower.indexOf(word))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b)[0] ?? 0;
  const start = Math.max(
    0,
    Math.min(text.length - limit + 2, hit - Math.floor(limit / 3)),
  );
  const end = start + limit - 2;
  return (
    (start ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "")
  );
}

function attachmentContext(documentsById, thread, input) {
  let ids = input.attachmentIds ?? [];
  if (
    !Array.isArray(ids) ||
    ids.length > 4 ||
    new Set(ids).size !== ids.length
  ) {
    throw new Error("Choose up to four different attachments.");
  }
  if (input.provider !== "local") {
    if (ids.length)
      throw new Error("Select a local model to send attachments.");
    return;
  }
  const query = String(input.text || "");
  const previous = thread.messages.findLast(
    (message) => message.role === "user" && message.attachments?.length,
  );
  const linked = new Map();
  let labelNumber = 0;
  for (const message of thread.messages) {
    for (const source of message.sources || []) {
      linked.set(source.attachmentId + "/" + source.sourceId, source.label);
      labelNumber = Math.max(labelNumber, Number(source.label.slice(1)) || 0);
    }
  }
  const references = new Set(
    [...query.matchAll(/\bS(\d+)\b/gi)].map((match) => "S" + match[1]),
  );
  if (!ids.length && references.size) {
    ids = [
      ...new Set(
        [...linked]
          .filter(([, label]) => references.has(label))
          .map(([key]) => key.split("/")[0]),
      ),
    ].slice(0, 4);
  }
  const last = thread.messages.at(-1);
  const immediateFollowUp =
    last?.sources?.length && !last.error && !previous?.attachmentFollowUp;
  if (
    !ids.length &&
    previous &&
    (immediateFollowUp ||
      /\b(attachment|file|screenshot|document|pdf|source|page|those shifts|that schedule|that assignment)\b/i.test(
        query,
      ))
  ) {
    ids = previous.attachments.map((item) => item.id);
  }
  if (!ids.length) return;
  const documents = ids.map((id) => {
    if (!documentsById.has(id)) throw new Error("Missing document: " + id);
    return documentsById.get(id);
  });
  const attachments = documents.map(
    ({ id, name, kind, pageCount, lineCount }) => ({
      id,
      name,
      kind,
      pageCount,
      lineCount,
    }),
  );
  const words = new Set(
    (query.toLowerCase().match(/[\p{L}\d]{3,}/gu) || []).filter(
      (word) => !commonWords.has(word),
    ),
  );
  const pages = new Set(
    [...query.matchAll(/\bpage\s+(\d+)\b/gi)].map((match) => Number(match[1])),
  );
  const candidates = documents.map((doc, d) =>
    doc.pages
      .flatMap((page) =>
        page.lines.map((line) => {
          const key = doc.id + "/" + line.id;
          const score =
            (references.has(linked.get(key)) ? 1000 : 0) +
            (pages.has(page.number) ? 100 : 0) +
            (line.text.toLowerCase().match(/[\p{L}\d]{3,}/gu) || []).reduce(
              (n, word) => n + Number(words.has(word)),
              0,
            );
          return { key, d, page: page.number, line, score };
        }),
      )
      .map((candidate, order) => ({ ...candidate, order }))
      .sort((a, b) => b.score - a.score || a.order - b.order),
  );
  const total = candidates.reduce((sum, entries) => sum + entries.length, 0);
  if (!total)
    throw new Error(
      "No readable text was found. Try a clearer image or a text PDF.",
    );
  let budget = 6000;
  const selected = [];
  const fullSize = candidates
    .flat()
    .reduce((sum, entry) => sum + entry.line.text.length + 36, 0);
  // Interleave files before applying the prompt budget so one long PDF cannot crowd out another file.
  for (
    let offset = 0;
    selected.length < 96 &&
    budget > 40 &&
    candidates.some((entries) => entries.length > offset);
    offset++
  ) {
    for (const entries of candidates) {
      const entry = entries[offset];
      if (!entry || selected.length >= 96) continue;
      const remaining = Math.min(4, total - selected.length);
      const limit =
        fullSize <= 6000
          ? budget - 36
          : Math.min(
              budget - 36,
              Math.max(720, Math.floor(budget / remaining) - 36),
            );
      if (limit < 32) continue;
      const value = excerpt(entry.line.text, limit, words);
      selected.push({ ...entry, value });
      budget -= value.length + 36;
    }
  }
  selected.sort((a, b) => a.d - b.d || a.order - b.order);
  const sources = [],
    rows = [];
  for (const { key, d, line, page, value } of selected) {
    const label = linked.get(key) || "S" + ++labelNumber;
    sources.push({
      label,
      attachmentId: documents[d].id,
      name: documents[d].name,
      sourceId: line.id,
      page,
      pageCount: documents[d].pageCount,
    });
    rows.push(
      "[" +
        label +
        "] File " +
        (d + 1) +
        ", page " +
        page +
        ": " +
        JSON.stringify(value),
    );
  }
  const shortened = selected.filter(
    (entry) => entry.value !== entry.line.text,
  ).length;
  const prompt = [
    "Local attachment excerpts (" +
      sources.length +
      " of " +
      total +
      " lines; " +
      shortened +
      " shortened).",
    ...documents.map(
      (doc, i) => "File " + (i + 1) + ": " + JSON.stringify(doc.name),
    ),
    ...rows,
    "End of attachment excerpts.",
    "Request: " + query,
  ].join("\n");
  return {
    attachments,
    sources,
    coverage: { included: sources.length, total, shortened },
    prompt,
  };
}

export { attachmentContext };

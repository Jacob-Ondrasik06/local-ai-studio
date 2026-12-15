# Local AI Studio

[Try the interactive demo](https://jacob-ondrasik06.github.io/#studio) · [Test runs](https://github.com/Jacob-Ondrasik06/local-ai-studio/actions/workflows/checks.yml) · [My other projects](https://github.com/Jacob-Ondrasik06/Jacob-Ondrasik06/blob/main/PROJECTS.md)

A small local model can only read part of a long document. When it cites a line, I want to be able to click through and decide whether the source actually supports the answer.

I built a Windows desktop workspace with Electron, Ollama, project-specific chats, dictation and a terminal. The app uses PDF.js for text and Windows OCR for scans. This standalone extract starts **after text extraction**. An in-memory map replaces the desktop file store, so you can test the selection logic without installing a model.

## Trace one answer

In the [fictional trial log](demo.mjs), a blue indicator flashes at 09:30. The operator pauses a minute later. The instruction to pause is on page two of a different document. The selector returns five labeled lines. Follow up about `S4` and the log still uses `S4` and `S5`, even without the checklist.

```sh
node --input-type=module -e "import {inspect} from './demo.mjs'; console.log(inspect().prompt)"
node --test
```

Use Node.js 22 or newer. No packages or network calls.

## Design notes

* [Context selection](context.mjs) ranks lines by prior labels, requested pages and matching words. It takes turns across files before restoring reading order. The limit is 96 lines and an approximate 6,000-character excerpt budget. A character budget is only an estimate of model context.
* [Provider handoff](handoff.mjs) checks whether a technical failure happened before any output appeared. In the app, the user can review a brief before starting a local chat. Attachments stay on the local path.
* [Tests](context.test.mjs) include a long first file with a match at the end, a missing document, a hosted request and a partial response.

The labels point to extracted text. A multi-column scan can produce a bad reading order, and retrieving a line cannot tell you whether a generated answer is correct. That is why the desktop view links back to the page.

---

An independent project by [Jacob Ondrasik](https://github.com/Jacob-Ondrasik06), developed with AI-assisted coding and review.

# Local Markdown issue tracker

## Specs and issues

- Keep one directory per feature at `.scratch/<feature-slug>/`.
- Publish the spec as `spec.md` in the feature directory.
- Publish each implementation ticket as `issues/<NN>-<slug>.md` in that directory. Number the files from `01`.
- Put a `Status:` line near the top of each issue. Use the strings in the [triage label mapping](triage-labels.md).
- Append comments and conversation history under `## Comments` at the bottom of the issue file.

Create the feature directory as needed when publishing a spec or ticket. To fetch a ticket, read the referenced path or resolve its number within the feature's `issues/` directory.

## Wayfinder

- Keep the effort map at `.scratch/<effort>/map.md` with sections for Notes, Decisions so far, and Fog.
- Keep each child ticket at `.scratch/<effort>/issues/<NN>-<slug>.md`, numbered from `01`. Put the question in the body and record `research`, `prototype`, `grilling`, or `task` on its `Type:` line.
- Record dependencies on a `Blocked by: NN, NN` line. A ticket becomes unblocked once all listed tickets are resolved.
- Pick the lowest-numbered open, unblocked, unclaimed ticket. Set `Status: claimed` and save before starting work.
- To resolve the ticket, add the answer under `## Answer`, set `Status: resolved`, and append a short summary and ticket link to Decisions so far in the map.

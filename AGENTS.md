## Project memory

At the start of each session, read `docs/README.md` and `docs/decisions.md` before working when present. These are local, Git-ignored notes and may be absent in a fresh checkout. Follow the user's latest instructions if they change the recorded context.

When progress, findings, or open questions change, update the handoff in `docs/README.md` in the same turn. Record agreed product and engineering decisions and their rationale in `docs/decisions.md`. Keep proposals separate from decisions and preserve the history when a choice changes. Keep confidential source material, raw data, and credentials out of these notes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

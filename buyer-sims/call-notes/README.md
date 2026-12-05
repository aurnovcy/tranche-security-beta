# Call notes (intake)

Notes from buyer conversations go here, one markdown file per call, and feed the same issue list as the simulated buyers.

**Every file in this folder today is SIMULATED.** The team has no customer calls on file yet, so these are sample notes written from the persona cards in `personas.json` to exercise the intake. They are not evidence of what buyers think and must never be quoted as customer feedback.

Each file starts with a header block:

```
source: simulated | real
persona: portops | dealvp | cto | ciso | ic | other
date: YYYY-MM-DD
```

Real notes later: drop a file here with `source: real`, or run `node buyer-sims/ingest-notes.mjs <file.md> --persona <id>`, which adds the header and copies it in. That script is the single place an API (for example a meeting-notes tool) would plug in; nothing is connected today.

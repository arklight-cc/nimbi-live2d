# Working in this repository

- This is the Live2D engine of nimbi's Live2D edition. The project-wide handoff and design live in the kernel
  repository: read `../nimbi-kernel/docs/HANDOFF.md` first, then `../nimbi-kernel/docs/DESIGN.md` (§1: bodies).
- It uses Live2D's official Cubism Core, so it shows **one built-in model and no other**: never add a way to
  load, pick or change models at run time (that would make any app using it an "Expandable Application" under
  Live2D's terms). Other models are the Integrated edition's (other engines).
- Never commit Live2D's files: Cubism Core and the model are fetched by `scripts/fetch.mjs` into `vendor/`.
- Depend only on `@arklight/nimbi-body` and outside libraries; never on the kernel's code or another engine.
- Never commit or display secrets or the owner's private information. Never use `--no-verify`.
- English for code, comments and docs.

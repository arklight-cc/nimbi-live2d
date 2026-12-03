# nimbi-live2d

The Live2D engine of nimbi's **Live2D edition**: Live2D's official Cubism Core through pixi-live2d-display
(MIT) shows one built-in model, with its own idle motions, and lays the pose `nimbi-body` works out on top
every frame (head and body turns added; eyes, gaze, mouth and breath set; expressions as parameter sets from
the model's profile, so a model without expression files still gets faces).

**One model, built in, no other.** With the official SDK, a way to load other models would make the app an
"Expandable Application" (Live2D's approval needed). For other models, use the Integrated edition.

Live2D's files are never in this repository. `scripts/fetch.mjs` fetches them into `vendor/`:

- Cubism Core for Web, from Live2D's own address. Whoever builds accepts the Live2D Proprietary Software
  License Agreement.
- The built-in model, for now Momose Hiyori, Live2D's sample (Live2D's CubismWebSamples), under the Live2D
  Free Material License Agreement. Check its terms before shipping it.

`profiles/hiyori.body.json` is the body's settings for her (feelings to her faces, and how she moves: larger
than the defaults, since Live2D's angles are not degrees of a real neck). `profiles/hiyori.json` is ours too: the model's file, its idle group, the framing, and its expressions as
parameter sets (`happy`, `smug`, `angry`, `sad`, `surprised`, `shy`).
`profiles/hiyori-evil.body.json` is a second one to compare: she bends from the waist only (her whole
avatar does not turn), and while quiet she now and then glances aside, her head well over to a side for a moment.

## Trying it

```
pnpm install
pnpm page [folder]
```

fetches, builds and serves the page on http://127.0.0.1:7470 with `body.json` from `folder` (default `data/`,
kept out of git; `"model": "built-in"`; copy `profiles/hiyori.body.json` there). Open it with `#token=<a window token with observe>`, or start the
server with `--token-from <.env file> <variable>` to give the page the token without typing it.
In the console, `nimbiBody.signals.apply({ name: 'body.feeling', data: { feeling: 'happy' } })` tries a feeling.

## License

nimbi-live2d is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General
Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option)
any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the
implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See [LICENSE](LICENSE).

If you run a changed version for others to use over a network (a bot, a service), you must offer them its source
(the license's section 13).

Live2D Cubism Core and the model are not part of this repository and are not covered by this license: they are
fetched from Live2D at build time under Live2D's own terms. As an additional permission under section 7, this
Program may be combined with Live2D Cubism Core and the result conveyed (the full text is at the top of
[LICENSE](LICENSE)).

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

## Trying it

```
pnpm install
pnpm page [folder]
```

fetches, builds and serves the page on http://127.0.0.1:7470 with `body.json` from `folder` (default `data/`,
kept out of git; `"model": "built-in"`; copy `profiles/hiyori.body.json` there). Open it with `#token=<a window token with observe>`, or start the
server with `--token-from <.env file> <variable>` to give the page the token without typing it.
In the console, `nimbiBody.signals.apply({ name: 'body.feeling', data: { feeling: 'happy' } })` tries a feeling.

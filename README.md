# Soul · Digital Living Beings

V8.7 of the Lira and Nova real-time portrait and particle experience. The static application, audio, textures, local face tracking models and WebAssembly runtimes are in `dist/`.

## Run locally

Run `python3 -m http.server 8080 --directory dist` and open [Morph](http://localhost:8080/?mode=morph) or [Compare particles](http://localhost:8080/?mode=morph&compare=1). Serve `dist/` over HTTPS for phone camera access. The app processes camera input on the device.

## Tests

Use Node.js 24. Run `for test in tests/*.mjs; do node "$test" || exit 1; done`. For the optional portrait inference checks, install ImageMagick and run `node tests/v81.mjs --portraits`.

See [CREDITS.md](CREDITS.md) for asset credits.

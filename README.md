# GLYPH//ALIVE V5.0 — On-device motion studio

**Still image. Living type.** A standalone browser-only edition of the original V4.0 project. It ports the Python processing pipeline to JavaScript while retaining the original `living-motion.js` renderer, region IDs, 220 × 92 cell grid, 1024 × 576 logical canvas and 10.4-second reveal/hold/zoom sequence. No Python server, Redis, cloud AI workers, account or upload endpoint is required.

## Quick start (Windows PowerShell)

1. Install Node.js 22 LTS (or a supported newer LTS): https://nodejs.org/ . Restart VS Code after installing it.
2. Extract the ZIP into `A:\Dev\glyph-alive-web` (do not overwrite V4.0).
3. In the project root:

```powershell
node --version
npm.cmd --version
npm.cmd install
npm.cmd run setup
npm.cmd test
npm.cmd run dev
```

Open http://127.0.0.1:5173. Leave this terminal running. Choose a single-person JPG, PNG or WebP photo, click Generate Portrait, wait for the local pipeline, then interact with the portrait. Use `Ctrl+C` to stop the server. If PowerShell blocks `npm.ps1`, use `npm.cmd` as shown (no execution-policy change needed).

`npm install` installs the pinned `@mediapipe/tasks-vision` package (0.10.21) and generates a package lock. `npm run setup` copies the runtime/wasm assets and downloads the official face, hand and multiclass selfie models from Google. The initial setup requires internet access. Downloaded model/runtime assets are excluded from Git and recreated during production builds. Node must be able to reach npm and Google Storage. `npm run dev` is a small dependency-free static HTTP server, not an AI server. No Vite is needed for this unbundled static application.

### Immediate demo (no npm downloads required)

If Node is already installed, `npm.cmd run dev` can display the bundled example without installing anything. Custom generation will not work until `npm install` and `npm run setup` succeed. `npm.cmd run build:demo` validates and copies the static source without requiring inference assets; **do not deploy this demo-only build as the working AI app**.

### Build & preview

```powershell
npm.cmd run build
npm.cmd run preview
```

Open http://127.0.0.1:4173. A production build verifies the presence of expected model/SDK files and checks every asset against Cloudflare Pages' 25 MiB per-file limit. Generated `dist/` is the only deployable folder. There are no Pages Functions.

## Architecture

```text
Local file / direct HTTPS image URL
  -> image decode and resolution limit
  -> classic Web Worker (MediaPipe CPU/WASM)
  -> face and real iris/eyelid landmarks
  -> optional bindi heuristic
  -> face-aware crop / multiclass foreground segmentation
  -> optional hand detection
  -> typed-array ASCII conversion (220 x 92)
  -> original living-motion.js renderer
  -> interactive preview and browser video/PNG export
```

The main-thread compatibility path is used for some Worker/OffscreenCanvas/runtime errors; it can briefly block the interface, including cancellation while synchronous inference runs. No fabricated landmarks are used when face detection fails. Iris movement uses the original source texture only when the detected iris is reliable. Bindi detection is a conservative color/contrast heuristic, not an AI classifier. A mole or other mark can be misclassified. Use the bindi switch to disable it.

The port uses Canvas and TypedArrays instead of OpenCV.js. Its blur, percentile, component and mask calculations are approximate equivalents of Python/OpenCV, not bit-identical. Only a single clear face is supported; the foreground component touching that face is selected. Multiple faces, very small faces and insufficient eye cells are rejected rather than drawing artificial eyes.

## Performance and mobile controls

| Profile | Max AI dimension | Canvas ratio | Target FPS | Hand model |
| --- | ---: | ---: | ---: | --- |
| Eco | 1024 | 1 | 30 | skipped |
| Balanced | 1280 | 1.5 | 45 | optional |
| Ultra | 1600 | 2 | 60 | optional |

Auto estimates device capacity and lowers the profile when rendering repeatedly exceeds its frame budget. Targets are not guarantees. One local worker per generation; models are executed sequentially and closed, and the worker is terminated on completion or cancellation. Static assets are served from the same origin and cached through standard HTTP caching; no user photo is cached by the app. The initial model download may be substantial. Browser support for WebAssembly, WebGL, OffscreenCanvas and MediaRecorder varies. Use modern Chrome/Edge on Windows and Chrome on Android or Safari on iOS. Real device and real inference testing remains essential. A compatibility fallback cannot make every old phone capable of inference.

- Mouse: move and click to create gaze/ripples.
- Touch: drag across the portrait and tap; drag within the canvas is reserved for interaction, scroll outside it.
- Fullscreen: native or CSS immersive fallback.
- Video: select duration and resolution; 15/20 seconds recommended with 10.4-second intro. Mobile Lite 768×432, Standard 1024×576, Full HD 1920×1080, 2K 2048×1152. Actual frame rate/format depend on device codecs. Keep tab visible during recording. PNG fallback and optional native share sheet are available.
- Photos: JPG/PNG/WebP, 8 MB encoded, 16 MP decoded maximum. Resize very large photos before selection; the browser may allocate the original decoded image before this validation. HEIC is not supported by the file filter. Direct URL mode requires HTTPS, a direct response without redirects, correct MIME, and CORS permission from its host. Save blocked images locally instead.

## Mobile testing before deployment

On a trusted private Wi-Fi only, optionally run:

```powershell
$env:HOST = '0.0.0.0'
npm.cmd run dev
ipconfig
```

Open `http://<PC-LAN-IPv4>:5173` on a phone on the same Wi-Fi. Windows firewall may require allowing Node on private networks. Plain LAN HTTP can restrict secure-context features; a real Cloudflare HTTPS deployment is the authoritative mobile test. Stop this dev server afterward. Do not expose the dev server to the public internet.

## Cloudflare Pages deployment (free static hosting)

1. Create a new GitHub repository `glyph-alive-web`. Review source attribution/license and the authorized example portrait before publishing.
2. From this directory, after `npm install` generated the lock file:

```powershell
git init
git branch -M main
git add .
git status
git commit -m "Release GLYPH ALIVE V5.0 - browser AI studio"
git remote add origin https://github.com/PrasannaShiremath/glyph-alive-web.git
git push -u origin main
```

If `origin` exists, check `git remote -v` rather than adding it again. Do not commit `node_modules`, personal photos, downloaded caches, or secrets. The original V4 repository remains independent.

3. In https://dash.cloudflare.com/ open Workers & Pages, create a Pages project with Git integration, select repository and `main` branch.
4. Set framework preset None, build command `npm run build`, output directory `dist`, root repository directory, build environment `NODE_VERSION=22`.
5. Deploy. Your assigned `*.pages.dev` address is served over HTTPS. The website makes no cloud inference calls. Cloudflare's free plan limits still apply (including 25 MiB per asset and deployment limits). Build checks explicitly stop oversized assets. If Google Storage is unavailable in the build environment, download the models in local setup and use Cloudflare's direct upload of the full `dist` directory after reviewing asset redistribution rights. Do not put models in Git unless redistribution is permitted.
6. Test the actual HTTPS URL on desktop and phones using several authorized portraits. Check real inference, eye alignment, crop, reveal, touch, fullscreen and video export. Initial model downloads and local device speed vary. The free hosting target is not a service-level guarantee.

Official references: https://developers.google.com/edge/mediapipe/solutions/setup_web ; https://developers.cloudflare.com/pages/platform/limits/ ; https://developers.cloudflare.com/pages/configuration/build-configuration/ .

## Privacy and safety

Photo bytes are not sent to a GLYPH server. Local processing releases source references and resets decoded canvases. Session reset clears data and video object URLs, and a 10-minute inactivity timer clears an inactive session while the page runs. Browser suspension, operating-system memory and user downloads are outside this guarantee. URL mode contacts the third-party image host; that host can see the request. No analytics or upload endpoint is included. The previous password-protected consented developer archive is deliberately not included: secure archive storage requires a separate authenticated backend, retention rules and explicit consent. Never put an admin password in public JavaScript.

## Troubleshooting

- `npm is not recognized`: install Node LTS and reopen terminal.
- PowerShell execution policy error: use `npm.cmd`.
- `EAI_AGAIN` or download error: check network, npm registry and Google Storage; run setup again. For Google-only failures, the setup script prints the exact model URL and destination for a manual download. Never install untrusted packages/models.
- Demo works but AI fails: confirm all files in `public/vendor/wasm` and `public/models`; run `npm run setup`, hard refresh; use current Chrome/Edge. Some devices lack required WebGL/WASM support.
- Cannot access image URL: download image and choose local file instead.
- No face / eye cells: choose a sharp single-person upper-body portrait with visible eyes.
- Low FPS or device memory pressure: choose Eco, disable hand detection, resize image, reduce export resolution, close other tabs.
- No video encoder: save PNG or use a supported browser; video cannot be guaranteed on every browser.
- Build asset over 25 MiB: do not bypass the size check; select an appropriate licensed runtime/asset distribution strategy.

## Validation status

- Node syntax checks and static demo build: passed.
- Synthetic landmarks / bindi present and absent / crop / region mapping / ASCII schema unit tests: passed (`npm test`).
- Desktop and mobile-sized Chromium interface checks with simulated worker responses: passed for demo, generation transition, quality setting, fullscreen and clear session. No actual phone test.
- Package installation and actual model download were blocked by DNS/network restrictions in the authoring environment. Full production asset build and real MediaPipe inference on photographs have not been verified. The new pipeline is an implementation candidate requiring local integration tests, not a production-certified release. Actual V5 video export and multi-browser compatibility also require verification.
- No website has been deployed yet.

## Project credits

Retains the user's original Living ASCII Portrait animation engine as adapted in GLYPH//ALIVE V3.4/V4.0. Preserve original upstream credits and license before public distribution; the upstream license was not supplied in the available project archive. MediaPipe Tasks Vision is a third-party dependency; check runtime and each model's applicable license/notice terms before redistributing. Bundled demo.jpg/demo.json are the example assets from V4.0 (NASA astronaut example, as documented in that project); review attribution and usage rights. No private portrait from the conversation is included.

# Logan Square

Project setup only. The diagnostic page checks WebGL 2 and displays the Three.js revision. See [AGENTS.md](AGENTS.md) for the visual brief and Chromebook targets.

## Local development

Use Node 24 and run `npm ci`, then `npm run dev`. Follow the printed URL including `/Logan-Square-Fps-Game/`.

Run `npm run build && npm test` to type-check, bundle and verify the Pages paths and PWA output. Run `npm run preview` to serve dist. On localhost or HTTPS, load once online, wait for service worker activation, then reload offline. The cache currently covers the setup page. Plan asset caching separately when models arrive.

## GitHub Pages

Select GitHub Actions under Settings → Pages → Source. Run Build and verify manually on main to publish. For automatic deployments on pushes to main set the repository Actions variable PAGES_ENABLED to true. Pull requests build and test only. Keep dist out of Git.

## Download a build

Open a successful Build and verify run under Actions. Under Artifacts, download Logan-Square-web. Extract the ZIP into a folder named Logan-Square-Fps-Game and serve its parent directory over localhost. Open /Logan-Square-Fps-Game/ on that server. Direct file opening is unsupported. GitHub Pages is optional for downloads and may expose the site publicly even for private repositories.

# Neon Drop — Offline PWA Game

A merge-and-drop puzzle game that works fully offline once installed.

## Files

- `index.html` — main app
- `game.js` — game logic
- `sw.js` — service worker (offline cache)
- `manifest.json` — PWA manifest
- `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` — icons

## How to host it (free, 2 minutes)

### Easiest: Netlify Drop
1. Go to **https://app.netlify.com/drop**
2. Drag this entire `neon-drop` folder onto the page
3. You'll get a URL like `https://random-name-123.netlify.app`
4. Open that URL in Safari on your iPhone
5. Tap Share → Add to Home Screen

### Alternative: GitHub Pages
1. Create a new GitHub repo
2. Upload all these files to it
3. Repo Settings → Pages → Source: `main` branch, root folder
4. Visit `https://yourusername.github.io/your-repo-name`

### Alternative: Vercel
1. Go to **https://vercel.com**
2. Drag-and-drop the folder in the dashboard, or use the CLI

## How offline works

- First visit online: the service worker caches everything (HTML, JS, icons, fonts)
- After that: works 100% offline, on planes, in subways, on airplane mode
- High score persists in localStorage

## Verifying offline mode

1. Open the hosted URL once while online
2. Wait for "OFFLINE READY" badge (top of screen, ~2 sec after load)
3. Turn on Airplane Mode
4. Refresh — game should still load

## Playing

- Tap/drag across the top to aim
- Release to drop the orb
- Two of the same color merge into the next tier
- Don't let orbs pile above the pink danger line

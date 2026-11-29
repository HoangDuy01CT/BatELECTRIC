# BATELECTRIC v1.5 – PWA package

BATELECTRIC is a browser-based electrical design and simulation workspace.

## What's included
- Existing v1.4 hybrid 2D / schematic workspace and wire tools.
- PWA manifest and service worker for installable, offline-capable app shell.
- The exact supplied BATELECTRIC logo is used in the website header and as the iPhone Home Screen icon.
- Apple web-app metadata, dark status bar and safe-area support.

## Deploy to GitHub Pages
1. Upload all files in this folder to the same published directory (keep the filenames and folder structure).
2. Enable GitHub Pages for the repository/branch as usual.
3. Open the deployed HTTPS URL in Safari on iPhone.
4. Tap Share → Add to Home Screen → Add.
5. Launch BATELECTRIC from the new Home Screen icon. It opens in standalone app mode.

## Notes
- iPhone installation is done through Safari's Share → Add to Home Screen; a website cannot silently install itself.
- The custom icon uses `apple-touch-icon.png`. The manifest icons are used by browsers/platforms that support PWA installation.
- Service-worker offline caching is same-origin and requires HTTPS (GitHub Pages provides HTTPS). The first visit must be online so the app shell can be cached.
- Existing browser localStorage projects remain tied to their original site origin. Export project JSON before changing from a local-file copy or another domain to GitHub Pages, then import it in the deployed app.
- The browser app is still a web app, not a native App Store binary.


## v1.6 Responsive update
- Improved iPhone safe-area handling and standalone display sizing.
- Reworked mobile header, view switch, workspace, toolbar, and bottom controls for iPhone 14 Pro Max and smaller screens.
- Preserved the existing circuit editor, simulation, PWA assets, and project features.

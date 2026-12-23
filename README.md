# VWK Dogs

A dog training and management app that runs in the browser and saves everything on the device.
No build step: host this folder as it is (for example with GitHub Pages) and open `index.html`.

- `js/config.js`: words, breeds, dropdown choices and profile fields. Edit this one to change them.
- `js/data.js`: backup format, merging and labels. `js/zip.js`: backups with photos and videos.
- `js/training.js`: training logs. `js/gear.js`: gear and training tools. `js/store.js`: on-device storage. `js/app.js`: the pages.
- Tests: `node --test`

Dogs are never stored in this code. Do not commit exported backup files to a public repository.

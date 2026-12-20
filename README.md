# Max and Ellie-Craft

A blocky pixel-art cave adventure where kids solve math problems to mine boulders, sneak past sleepy bats, fix bridges, rescue Crystal the hedgehog and battle silly monsters with a team of pets. Designed by Max and Ellie.

Play it: https://mpantonishen.github.io/Max-and-ellie-craft/

## How it works
- Camp has Rescue Crystal, Battle Quest, the Workshop, the Egg Nest (with the Hat Shop) and the Monster Book.
- The whole game is one file: `index.html` (plain HTML, CSS and JavaScript, no build step).
- Progress saves in the browser (localStorage key `maxellie.craft.v2`), separately for each computer login.
- "Save game to file" at camp downloads a backup; "Load a save file" on the start screen restores it.
- Learning settings (per player): read-aloud, math problem types and sizes, reading challenges and their share, and a progress page from the skill tracker.

## Updating
Edit `index.html` and push to `main`. GitHub Pages republishes in about a minute; players get the new version on refresh.

Every update must keep existing saves loading:
- Save changes go in `MIGR` (one small migration per `SCHEMA` step) and `fixProfile()`. Never delete or rename a saved field.
- Run `node tests/check.js` before every push. It loads every save in `tests/saves/`, checks nothing was lost, opens every screen, and checks that every generated question has exactly one right answer. Add a copy of any new save shape to `tests/saves/`.
- Updates migrate progress and never lose it. When a change isn't purely additive (for example a renamed item or a rebalanced stat), convert the old value to the closest new one in a migration, and keep the old field.
- Backups the game keeps by itself, per Mac login:
  - a copy before every update (`maxellie.craft.pre.<date>.from-<version>`, newest 5), made whenever `APPVER` changes, so bump `APPVER` with every release;
  - a daily copy (`maxellie.craft.snap.<date>`, newest 7);
  - unreadable saves parked under `maxellie.craft.broken.<time>`;
  - one undo for the last restore, load or removal (`maxellie.craft.undo`);
  - backup files in a folder on the Mac, if a grown-up picks one in Settings (Chrome's File System Access): one file per player per day plus one before every update, all loadable with "Load a save file". Without a folder, the game reminds the kids once a week to save a backup file to Downloads.
- Settings shows the browser backups for each player with a Restore button.

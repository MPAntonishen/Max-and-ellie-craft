# Max and Ellie-Craft

A blocky pixel-art cave adventure where kids solve math problems to mine boulders, sneak past sleepy bats, fix bridges, rescue Crystal the hedgehog and battle silly monsters with a team of pets. Designed by Max and Ellie.

Play it: https://mpantonishen.github.io/Max-and-ellie-craft/

## How it works
- The whole game is one file: `index.html` (plain HTML, CSS and JavaScript, no build step).
- Progress saves in the browser (localStorage key `maxellie.craft.v2`), separately for each computer login.
- "Save game to file" at camp downloads a backup; "Load a save file" on the start screen restores it.
- Math settings (per player) choose problem types, number size, answer style and picture helpers.

## Updating
Edit `index.html` and push to `main`. GitHub Pages republishes in about a minute; players get the new version on refresh.

Every update must keep existing saves loading:
- Save changes go in `MIGR` (one small migration per `SCHEMA` step) and `fixProfile()`. Never delete or rename a saved field.
- Run `node tests/check.js` before every push. It loads every save in `tests/saves/`, checks nothing was lost, opens every screen, and checks that every generated question has exactly one right answer. Add a copy of any new save shape to `tests/saves/`.
- The game keeps 3 daily snapshots (`maxellie.craft.snap.<date>`), parks unreadable saves under `maxellie.craft.broken.<time>`, and keeps one undo for the last restore, load or removal (`maxellie.craft.undo`).

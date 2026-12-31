# fuse-tree

A file tree for Claude Code that shows where Claude is working. A spark runs down the branch to the file being edited, and a ring at the top charges while edits keep coming.

- The file Claude just wrote burns white, then cools over ten minutes. Files it only read glow for about a minute.
- Edits less than 45 seconds apart chain into a badge (×2, ×3, …). The bar under it is the time left to keep the chain.
- The big number is lines added since the last commit. The number in the ring is how many files changed.
- A commit sends a wave out of the ring and lets the heat out.
- The small bars on a row show how big its change is next to the biggest one in view.

`/fuse` shows or hides it, `/fuse <path>` opens it on another folder. `Shortcuts` at the bottom lists the keys.

Settings are in `/config` under fuse-tree. `Glow colour` takes ember, ice, mint, gold, violet or mono, or follows `/hud theme` when usage-hud is on. `Glow and motion` off keeps the colours and stops everything moving; the system's reduced motion setting does the same.

The glow draws in the desktop app. The terminal gets the plainer tree this mod started from.

## Credit

The file, git, search and preview code comes from [filetree](https://github.com/data-goblin/claude-code-filetree) 0.15.4 by Kurt Buhler and its contributors, under the MIT licence in `LICENSE`. fuse-tree replaces the desktop drawing and adds the heat, the chain badge and the fuse. Both can be on at once.

# fuse-tree

A file tree for Claude Code that shows where Claude is working, with a small creature on top that fills up as it writes.

![The pane in three colour sets, with liquid pouring down to the file being edited and light running through its name](docs/light.webp)

- The last three files Claude changed keep fixed rows at the top. Click one to find it in the tree.
- While Claude works, a light runs through the letters of the file it is editing, the way the CLI lights its own working verb. The file then cools over ten minutes.
- When Claude works inside a closed folder, the folder glows and stays closed. Set `Follow Claude` to `on` if you want folders to open and the tree to scroll along.
- When Claude starts writing in another folder, the tree goes there with it, in the middle of the turn. See [Following Claude](#following-claude).
- The big number is lines added since the last commit, with lines removed beside it and the changed files and branch below. Outside a git repo the last three files sit there instead.
- The creature in the header fills with the set's colour as edits land and drains as they cool. Its eyes go side to side while Claude reads, look down while it writes, and follow your pointer. It smiles at a commit, sleeps when nothing has happened for 45 seconds, and hops if you click it.
- Edits less than 45 seconds apart chain into a badge (×2, ×3, …).

## What the colours mean

Each colour set picks its own shades, but the jobs stay the same.

| Colour | Job |
|---|---|
| The set's own colour, with a glow | Claude wrote this. The brighter it is, the more recent. |
| Muted name on a dotted branch | Claude read this in the last minute |
| Mint, sky or lilac | Committed, and commits not pushed yet (↑) |
| Lime, lemon or green | Lines added, new files |
| Rose or pink | Lines removed, deleted files |
| Orange | Needs you: conflicts, commits to pull (↓), failed commands |

File icons have a quieter tint by type: blue for code, amber for JSON and config, green for shell scripts, teal for data, purple for media, rust for packages and archives. The tint fades when it would look too much like the set's own colour.

The five squares on a row show how big its change is next to the biggest one in view, split between added and removed.

## What moves

Three things keep moving while Claude works. The first two end within a few seconds of it stopping:

- A light crosses the name being edited every 2.4 seconds, for up to two minutes after the edit. Other files written in the last half minute answer it, softer and a beat later.
- A word beside the folder name says what Claude is doing: Writing, Reading, Searching, Running, Browsing, Delegating, Committing. Between tools it goes back to Musing.
- The creature looks around and blinks. It stops when it falls asleep, and then nothing in the header runs at all.

All three pause when the window loses focus. Everything else plays once:

- Liquid pours down the branch to the file being edited, splashes into it, and the name lights from there. Two more drops follow, then the branch stays full until the next edit and drains when Claude finishes. It stays on a file for at least 1.2 seconds, so quick edits across several files don't make it flicker.
- The creature's level rises with a slosh and a few bubbles, and the squares on the edited row fill in with a short white peak.
- The line count rolls to its new value, last digit first.
- At 10, 25, 50 or 100 edits in a chain the creature hops and light crosses the badge.
- A commit sends a ring out from the creature, runs a light along the line under the header, ticks off the files it took and lights their names once.

## Following Claude

The tree moves during the turn, to the git repo or folder Claude is writing in. Your open folders, cursor and scroll position in the old one are there when you come back, and the `back to …` button in the toolbar returns to the session's own folder.

It tries not to move when you wouldn't want it to:

- One write is enough if the folder on screen has been quiet for 10 seconds. If Claude is busy in both, it takes two in a row.
- Subagents move it only when the main work is quiet.
- After you click, scroll or type in the tree it holds still for 20 seconds, and a folder you picked yourself stays for two minutes.
- Temp folders, caches, `~/Library` and Claude's own notes never move it. Reading never does either.

`Follow work` off turns this off, and `Pinned root` keeps the tree on one folder.

## Install

```
/plugin install fuse-tree --marketplace xzycd/fuse-tree
```

`/fuse` shows or hides it, `/fuse <path>` opens it on another folder, and `/fuse changes` replies in the chat with up to 30 changed files and their line counts. `Shortcuts` at the bottom lists the keys.

Settings are in `/config` under fuse-tree. `Glow colour` takes ember, ice, mint, gold, violet or mono, or follows `/hud theme` when usage-hud is on. `Glow and motion` off keeps the colours and stops everything moving; the system's reduced motion setting does the same.

The glow draws in the desktop app. The phone app does not show it: over Remote Control, [what a mod draws appears only on your computer](https://code.claude.com/docs/en/plugins/mods/overview#where-mods-run) (checked January 2027). `/fuse changes` answers with the changed files as text in the chat, so it needs no pane; that reply hasn't been checked on a phone yet. The terminal gets the plainer tree this mod started from, which scrolls to Claude's edits unless `Follow Claude` is `off`.

## Cost per edit

Measured with `claude plugin test` on 1 January 2027: 20 edits in a repo with two folders of 120 files, on the desktop surface, with ten chat messages on screen and the tree set to follow Claude.

| | filetree 0.15.4 | fuse-tree 0.4.0 |
|---|---|---|
| Time per edit | 58 ms | 19 ms |
| Pane redraws per edit | 3 | 1.25 |
| Chat messages rechecked per edit | 20 | 0 |
| Processes started per edit | 4.15 | 2 |
| Size of one drawing | 194 KB for 48 rows | 107 KB for 123 rows |
| Sandboxed elements in the pane | 65 | 11 |
| File checks in two idle minutes | 240 | 48 |

With the default `calm` setting folders stay closed, and an edit took 8 ms. Times vary by a third or so between runs; the counts don't.

Version 0.9.0 draws the same number of times per edit as 0.4.0 and asks git for less. Reading git took 306 ms in a repo with 500 npm packages installed and now takes 11 ms (median of five, 2 January 2027). With the pane closed, edits start no git at all. The creature's eyes send at most 37 messages a second, where the app's limit is 400, and none while it sleeps.

## Credit

The file, git, search and preview code comes from [filetree](https://github.com/data-goblin/claude-code-filetree) 0.15.4 by Kurt Buhler and its contributors, under the MIT licence in `LICENSE`. fuse-tree replaces the desktop drawing and adds the heat, the creature, the chain badge, the fuse, the three fixed rows and the live follow.

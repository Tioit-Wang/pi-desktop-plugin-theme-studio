# Draft synchronization and recovery

The renderer keeps one open project. A draft can already be synchronized to
the project store while still differing from its explicitly saved version.
Only the former is required to switch; switching never implicitly saves or
applies a theme.

## Switching (E19)

Selection, creation, copying, import and active-project deletion use the same
precondition. Wait for the current patch, then reject outstanding local
changes, unresolved external updates, conflicts and failed synchronization.
The latest navigation owns the result. Editing, undoing or redoing cancels
pending navigation. A fully synchronized AI refresh of the source project
does not cancel a plain switch; unresolved local edits still block it.
Commit the target ID and draft together only after a
successful read, then remember the selection. A cancelled navigation does
not roll back a project already created by the plugin process.

Check that a failed write or a same-property conflict leaves the original
project, draft and undo stack accessible across attempted switches and
imports. Retry after restoring connectivity, or explicitly discard local
changes to reload the remote draft. Return two project reads in reverse
order and verify only the latest selection is remembered.

## Concurrent edits (E17, E24)

An incoming head is a notification, not a new patch base. Merge and retry
send the proposal at its original revision. The project layer performs the
three-way reconciliation and enforces write protections. A rejected merge
keeps the local draft and history. Choosing either side of a conflict asks
for confirmation of the affected paths and merges unrelated edits. Duplicate
selectors without stable identity are handled as a group. The resulting
patch still uses the reviewed revision, so later edits are checked again.

Rebase bounded local undo/redo snapshots and edits made during a write on
the acknowledged changes. Check independent selectors and declarations,
overlapping declarations, duplicate selectors, and edits made while a patch
is pending. Re-read the project after merge, manual undo/redo and AI group
undo; each undo must preserve the other editor's independent changes.

## Startup (E20)

Library errors, an empty list, an unreadable draft and an unavailable private
plugin channel have distinct recovery messages. Retry in place or select a
different readable project. Live preview capability is separate: an absent
or incompatible preview must not prevent draft editing. Rechecking preview
must preserve the draft and history. No recovery action resets plugin data,
bypasses trial confirmation or substitutes a screenshot for the live canvas.

Run `node --test tests/draft-sync.test.mjs tests/live-canvas.test.mjs tests/v2-core.mjs`
from the plugin root. The draft suite uses the real renderer store and project
layer with controlled bridge replies and isolated temporary project files.

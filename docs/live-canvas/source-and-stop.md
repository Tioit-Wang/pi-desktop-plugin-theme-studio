# Live canvas: source recovery and turn closure

## Stop versus hide (E17, E19, E22)

Hiding a canvas leaves its work running. Stopping it closes active and idle transactions and pending turn snapshots for that canvas. Completed revisions remain in history. The session and turn ID identify the root and its children together, including for actions such as fork, create and asset import that do not bind a new canvas. A new turn can start independently.

A normal root completion permits background children to continue. Cancellation, failure and explicit stop do not. The plugin keeps up to 64 start snapshots, 64 transactions and 1,024 recent end markers in memory. These are not durable permissions: the host must not dispatch stale work after plugin disposal or beyond the retention window. Legacy calls without turn identity cannot be correlated across invocations.

## Imported CSS (E14)

Unlocking permits changes to the working text, not deletion or renaming. The source file named by the import metadata (normally `imported.css`) compiles before generated rules. Other files follow the generated rules. Relocking protects the current text, not just the original import. The original remains available for comparison.

If an older editor renamed or removed the source, the code panel keeps the files read-only rather than guessing which file is the source. Select the renamed file and confirm moving it back to the source name to retain edits. Alternatively, confirm restoring the pristine original as a new source file without removing any existing file. Both operations relock the source. Check the result before saving: moving a file back places it before generated rules, and restoring the pristine original leaves any later overrides in place. AI tools cannot select a recovery option.

## Verification

Run `node --test tests/source-and-stop.test.mjs tests/live-canvas.test.mjs tests/v2-live-source.test.mjs`. For E04, the editor scenario checks Tidal against its declared palette, then patches a distinct sidebar token and CSS rule through the edit tool, checks the real iframe's computed color, and undoes the patch. Disabling live stylesheet delivery must fail this check.

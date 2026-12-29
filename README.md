# Handwriting for Obsidian

An Obsidian community plugin for handwriting, highlighting, erasing, and lasso selection with Apple Pencil and other pen input.

## Current release

Version `1.10.14`.

This release includes:

- Pinch-only note zoom capped at 150%.
- Notes open at 150% by default; saved per-note camera zoom and position are restored when available.
- A floating zoom percentage readout that sets the note to 150% when tapped.
- Sharper settled handwriting after zooming with optimized redraw and compositing behavior.
- Adaptive raster overscan that keeps 150% pinch-zoom handwriting at the requested Retina resolution without exceeding the canvas memory budget.
- A strict resize-path fix and an opt-in rendering comparison for separating raster, compositing, curve, and thin-stroke causes of softness.
- A refined fountain-pen style for new Apple Pencil strokes, with smoother pressure transitions, controlled speed thinning, rounded caps, selectable pressure profiles, and saved per-stroke style metadata. The default Fountain v3 is derived from the v2 pressure curve, keeps light horizontal strokes at the v2 width, makes firm strokes up to 15% fuller, and uses a 0° nib with 30% thicker vertical strokes. Existing v1/v2 and legacy v3 handwriting remains preserved.
- A permanent note-local SVG layer for completed handwriting. It stays outside the scaled editor for crisp 100–150% presentation, remains clipped to the note viewport, and cannot cover sidebars or app chrome. Canvas remains available as the compatibility fallback and continues to handle live Pencil ink.
- SVG panning keeps the camera viewport and displayed crop separate, so handwriting retains its size while the note moves.
- Finger panning on ink-heavy notes coalesces scroll work onto one animation frame, defers non-edge extent maintenance until the gesture settles, and keeps a wider retained SVG coverage window to reduce redraws.
- Zooming below 100% no longer leaves a zoom-dependent blank region at the bottom of the note viewport.
- Note editor identity refreshes no longer reset an active note's viewport to the top; transient layout gaps preserve the current scroll position and genuine note switches retain their saved camera behavior.
- Portable SVG snapshots stored in a comment-free managed HTML block, keeping handwritten notes readable when the plugin is disabled or removed.
- Portable snapshots refresh automatically when handwriting changes. Active notes keep their two latest recognized SVG snapshots; note-linked, recovery-protected, or unrecognized snapshots are preserved. Snapshots for erased handwriting retain a 2-day recovery period, and confirmed snapshots belonging to deleted notes are cleaned up automatically, including during retrospective startup reconciliation. Automatic cleanup permanently deletes eligible snapshot attachments by default; change **Automatic snapshot deletion** to **Move to trash** in settings when recoverability is preferred.
- Snapshot cleanup is safe when note opening, background reconciliation, and note deletion overlap. Existing deletion markers are reused, and notes without handwriting are not rewritten.
- Infinite canvas is enabled by default. On the first run after this migration, existing saved global and per-note canvas choices are reset once; later choices remain respected.
- If a portable snapshot update fails, **Bug report: show portable snapshot error** opens a selectable report on iPad with the plugin version, diagnostic revision, failing stage, cleanup operation, affected file, publication outcome, and exception; it does not include note contents.
- **Restore handwriting from SVG backup** creates a separate editable recovery note. Existing backups recover their visible outline geometry; new snapshots also carry the original editable stroke data. After reviewing the recovery note, **Finish handwriting recovery review** can keep it or replace only the original note's handwriting while preserving the original text.
- On mobile, the two-finger swipe that invokes Obsidian's **Navigate back** action is disabled, so pinch zooming cannot return to the previous note. Back buttons, commands, and forward navigation remain available.
- Toolbar active highlights and enabled/disabled states update immediately for Pen, Highlighter, Eraser, Lasso, Insert space, Keyboard mode, and history actions; Pan remains available through its command and hotkey, while lasso Copy/Delete actions are available from the contextual popup.
- On iPad, the handwriting toolbar integrates into the pane's existing right-side actions row, with a compact horizontally swipeable tool rail. The expand/collapse arrow is removed, while Undo and Redo live in a right-aligned row directly below the pane header. If the pane header is unavailable, the toolbar falls back to the top dock.
- Selecting Pen, Highlighter, or Eraser now opens its complete colour, thickness, preset, or eraser-size options immediately. The options float in the pane overlay so a narrow, horizontally scrolling header cannot clip them; tapping the active tool toggles its options while keeping the tool selected.
- The pen starts at 5 px whenever a new or existing Markdown note is opened; highlighter sizing and existing handwriting are unchanged.
- Editable handwriting preserved in the plugin's `.handwriting` sidecar storage when the plugin is re-enabled.
- After an erase gesture ends, the selected tool automatically returns to the pen or highlighter that was active before erasing.
- After lassoing handwriting in a Markdown note, tap inside the selection, choose **Style**, then reuse the existing Pen/Highlighter options to edit selected ink colours and thickness. Pen thickness is constrained to 3–7 px; mixed selections keep pen and highlighter changes separate, and the complete style edit is undoable as one operation.
- After lassoing handwriting in a Markdown note or PDF, tap inside the selection to **Cut**, **Copy**, **Duplicate**, or **Delete** the selected editable strokes. Copy and Cut use the existing handwriting clipboard; Duplicate creates a small offset copy and selects it; each edit is undoable.
- The lasso action popup uses compact Cut, Copy, Duplicate, Delete, and Style icons with accessible labels. It is centered above the selected ink when possible, flips below near the viewport edge, and no longer extends from the handwriting toolbar.
- Duplicate lasso Copy, Delete, and Paste buttons are not repeated in the toolbar; Copy, Cut, Duplicate, Delete, and Style remain available from the contextual popup.
- In Lasso mode, hold the Apple Pencil still on the canvas to reveal a Paste icon beside the hold point. Tap it to place copied handwriting with its centre at that point; moving or releasing without tapping cancels the offer.
- The native iPad touch-callout/loupe is suppressed on handwriting surfaces while ordinary Markdown and PDF text interactions remain unchanged outside handwriting mode.
- After lassoing handwriting, drag the bottom-right selection handle with the pen around the selection centre to rotate it. Radial movement from that same handle continues to resize the selection; rotation and resizing each commit as one undoable operation.
- The lasso selection frame stays oriented with rotated handwriting: its dotted border, corner handles, and rotation cue move together with the selected ink and remain available after the pen is lifted.
- The contextual lasso action and Style popups follow the selected ink through scrolling, zooming, moving, resizing, and rotation instead of being anchored to the toolbar.
- Live Apple Pencil fountain strokes now use incremental SVG presentation while the Pencil is down, keeping the active handwriting sharp without sacrificing the canvas fallback or frame-batched input path.
- Active SVG handwriting now hides and restores the wet canvas and pen tile as one visibility transaction, preventing a visible style transition when the Pencil is lifted.
- Developer diagnostics include an opt-in handwriting performance recorder. It measures input handling, live rendering, canvas allocation, layout, SVG reconciliation, autosave serialization/hashing/I/O, and portable snapshot work for the active Markdown editor, then reports frame gaps over 33.3 ms without including note paths, text, coordinates, SVG paths, hashes, or exception messages.

See [CHANGELOG.md](CHANGELOG.md) for the reconstructed release history.

## Installation

This repository contains the compiled plugin bundle. To install it manually, copy `main.js`, `styles.css`, and `manifest.json` into:

```text
<vault>/.obsidian/plugins/handwriting/
```

Then enable **Handwriting** in Obsidian's community-plugin settings.

## Verification

The repository includes deterministic checks for the zoom behavior and portable snapshot lifecycle:

```bash
node --check main.js
node --check tools/portable-snapshot-source.js
node --check tools/render-quality-source.js
node --check tools/fountain-ink-source.js
node --check tools/inject-fountain-ink.cjs
node --check tools/patch-fountain-bundle.cjs
node --check tools/patch-fountain-live.cjs
node --check tools/patch-fountain-options.cjs
node --check tools/patch-fountain-builder-options.cjs
node --check tools/patch-fountain-primary.cjs
node --check tools/patch-fountain-settings.cjs
node --check tools/patch-fountain-profile-setting.cjs
node --check tools/patch-fountain-v3.cjs
node --check tools/patch-remove-classic.cjs
node --check tools/verify-classic-removal.cjs
node --check tools/verify-handwriting-raster.cjs
node --check tools/verify-handwriting-resize.cjs
node --check tools/verify-handwriting-render-quality.cjs
node --check tools/patch-toolbar-dock.cjs
node --check tools/verify-toolbar-dock.cjs
node --check tools/patch-remove-lasso-toolbar-duplicates.cjs
node --check tools/verify-lasso-toolbar-duplicates.cjs
node --check tools/patch-lasso-hold-paste.cjs
node --check tools/test-lasso-paste-placement.cjs
node --check tools/verify-fountain-ink.cjs
node --check tools/verify-fountain-storage.cjs
node --check tools/verify-fountain-integration.cjs
node --check tools/committed-svg-source.js
node --check tools/inject-committed-svg.cjs
node --check tools/patch-committed-svg.cjs
node --check tools/settled-svg-presentation-source.js
node --check tools/inject-settled-svg.cjs
node --check tools/patch-settled-svg.cjs
node --check tools/patch-settled-svg-contained.cjs
node --check tools/patch-permanent-svg-layer.cjs
node --check tools/patch-permanent-svg-settings.cjs
node --check tools/patch-permanent-svg-fallback.cjs
node --check tools/patch-svg-latency.cjs
node --check tools/verify-settled-svg-presentation.cjs
node --check tools/verify-committed-svg.cjs
node --check tools/verify-committed-svg-integration.cjs
node --check tools/verify-handwriting-zoom.cjs
node --check tools/verify-portable-snapshot.cjs
node --check tools/verify-portable-snapshot-retention.cjs
node --check tools/verify-portable-snapshot-diagnostics.cjs
node --check tools/performance-recorder-source.js
node --check tools/patch-performance-recorder.cjs
node --check tools/verify-performance-recorder.cjs
node --check tools/verify-performance-recorder-hooks.cjs
node --check tools/pan-smoothness-source.js
node --check tools/patch-pan-smoothness.cjs
node --check tools/verify-pan-smoothness.cjs
node --check tools/svg-recovery-source.js
node --check tools/svg-recovery-manager-source.js
node --check tools/patch-svg-recovery.cjs
node --check tools/verify-svg-recovery.cjs
node --check tools/verify-svg-recovery-manager.cjs
node --check tools/verify-svg-recovery-workflow.cjs
node --check tools/swipe-back-guard-source.js
node --check tools/patch-handwriting-gesture-lifecycle.cjs
node --check tools/verify-handwriting-gesture-lifecycle.cjs
node --check tools/verify-swipe-back-gesture.cjs
node --check tools/eraser-tool-restore-source.js
node --check tools/inject-eraser-tool-restore.cjs
node --check tools/patch-eraser-tool-restore.cjs
node --check tools/verify-eraser-tool-restore.cjs
node --check tools/patch-pen-size.cjs
node --check tools/patch-lasso-resize.cjs
node --check tools/patch-lasso-rotate.cjs
node --check tools/patch-lasso-selection-frame.cjs
node --check tools/patch-selection-style.cjs
node --check tools/patch-selection-actions.cjs
node --check tools/patch-selection-contextual-popup.cjs
node --check tools/patch-selection-layout.cjs
node --check tools/patch-selection-overlay.cjs
node --check tools/patch-whats-new.cjs
node --check tools/patch-toolbar-active-state.cjs
node --check tools/patch-toolbar-options.cjs
node --check tools/verify-toolbar-options.cjs
node --check tools/patch-infinite-canvas-migration.cjs
node --check tools/verify-pen-size.cjs
node --check tools/verify-lasso-resize.cjs
node --check tools/verify-selection-style.cjs
node tools/verify-handwriting-raster.cjs
node tools/verify-handwriting-resize.cjs
node tools/verify-handwriting-render-quality.cjs
node tools/verify-fountain-ink.cjs
node tools/verify-fountain-storage.cjs
node tools/verify-fountain-integration.cjs
node tools/patch-fountain-v3.cjs --check
node tools/verify-classic-removal.cjs
node tools/verify-committed-svg.cjs
node tools/verify-committed-svg-integration.cjs
node tools/verify-settled-svg-presentation.cjs
node tools/verify-handwriting-zoom.cjs
node tools/verify-portable-snapshot.cjs
node tools/verify-portable-snapshot-retention.cjs
node tools/verify-portable-snapshot-diagnostics.cjs
node tools/verify-performance-recorder.cjs
node tools/verify-performance-recorder-hooks.cjs
node tools/verify-svg-recovery.cjs
node tools/verify-svg-recovery-manager.cjs
node tools/verify-svg-recovery-workflow.cjs
node tools/verify-handwriting-gesture-lifecycle.cjs
node tools/verify-swipe-back-gesture.cjs
node tools/verify-eraser-tool-restore.cjs
node tools/verify-pen-size.cjs
node tools/verify-lasso-resize.cjs
node tools/verify-lasso-rotate.cjs
node tools/verify-selection-style.cjs
node tools/verify-selection-actions.cjs
node tools/verify-selection-layout.cjs
node tools/verify-restored-toolbar.cjs
node tools/verify-whats-new.cjs
node tools/verify-toolbar-active-state.cjs
node tools/verify-lasso-toolbar-duplicates.cjs
node tools/patch-lasso-hold-paste.cjs --check
node tools/test-lasso-paste-placement.cjs
node tools/verify-infinite-canvas-migration.cjs
```

For the rendering investigation, install the three distributable files, enable **Developer diagnostics**, reload the plugin, and run **Diagnostics: compare handwriting rendering**. Check the synthetic fixture and the last-stroke replay at 100%, 125%, and 150%, then use **Copy report** for the measured canvas and compositing data.

When a note shows the portable snapshot update notice on iPad, open the command palette and run **Bug report: show portable snapshot error**. Tap **Copy** in the report and share the text; it identifies the plugin/diagnostic revision and whether loading, rendering, attachment creation, note update, or a specific cleanup operation failed without including the note body.

Completed SVG ink now uses the permanent note-local layer automatically. Compare the same note at 100% and 150%, verify that it remains below sidebars and other UI, confirm that **Diagnostics: show zoom report** opens, and test Pencil lift, scrolling, pinch zoom, erasing, and lasso selection. If the note root cannot be mapped safely, the plugin hides SVG and restores Canvas rendering for that note session.

The zoom report's `svg handoff` line measures the JavaScript time from SVG publication start to the completed presentation update. `completed ink` also reports `lastIncrementalMs`, `incrementalUpserts`, and `attributeWrites`; after a normal Pencil lift, the upsert count should increase by the number of newly completed strokes while existing paths remain cached.

New strokes use the selected **Fountain v3 — Fuller & directional** profile under Handwriting settings by default. It is derived from v2, keeps light horizontal strokes at the v2 width, makes firm strokes fuller, and makes vertical strokes 30% wider than horizontal strokes. **Expanded pressure v2** remains available for future strokes. Existing handwriting keeps its saved renderer, nib metadata and v3 revision; changing the profile affects only new strokes.

To investigate writing latency, enable **Developer diagnostics**, reload the plugin, open the affected Markdown note, and run **Diagnostics: start handwriting performance recording**. Reproduce the hitch while writing, then run **Diagnostics: stop handwriting performance recording**. The selectable report shows the largest animation-frame gaps and the synchronous or asynchronous stages overlapping each gap. **Diagnostics: show handwriting performance report** displays the current report without stopping an active recording. A session stops automatically after five minutes, when the active note changes, when its pane is unmounted, or when the document becomes hidden.

## Input modes

Each Markdown note editor shows a **Handwriting / Typing** mode control. The mode is global across open notes: Handwriting starts selected whenever the plugin loads, and switching modes updates every open note and notes opened afterward.

In Handwriting mode, note text input, paste, cut, drag-and-drop, and IME composition are blocked, and tapping the note does not focus the editor or open the keyboard. In Typing mode, normal Markdown editing is restored while the handwriting toolbar is hidden and handwriting commands are disabled. Mode transitions explicitly re-measure the note viewport so existing text and handwriting remain visible and preserved in both modes.

## Repository contents

This is a compiled bundle rather than the original source/build repository. The public repository includes the plugin bundle, release notes, design records, and verification tools. Local Obsidian settings and handwriting data are intentionally excluded.

## Credits

Handwriting is authored by Alan. Support is available through [Ko-fi](https://ko-fi.com/ellimistafk).

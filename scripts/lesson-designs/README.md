# Lesson design generator

This generator writes `docs/lesson-designs/<slug>.md`, one file per published lesson.
- Each file is the 부록 A design template from `docs/content-authoring-guide.ko.md`, filled in from the lesson JSON in `content/`.
- The per-lesson ✍️ 작성 팁 are added from `tips.py`.
- `docs/lesson-designs/README.md` is written by hand. The generator doesn't touch it.

```bash
python3 scripts/lesson-designs/design.py
```

- It needs Python 3 and the standard library only. It works from any directory, and it writes no `__pycache__` (`sys.dont_write_bytecode`).
- It prints the line count of every ✎ caption (assemble instruction and experiment question, per band) at 24 chars per line.
- It exits non-zero if any caption is over 3 lines.
- Running it twice gives byte-identical output.

## When to run it

Run it after any change to one of these:
- a lesson JSON that has a design doc;
- `content/catalogs/making-parts.ko.json` (part names);
- `content/concepts.json` (concept names).

Then commit the regenerated docs. Check `git diff docs/lesson-designs/` after a run: only the lines you meant to change should appear.

## Files

| File | Contents |
|---|---|
| `design.py` | The renderer. The lesson list is at the bottom, and Korean labels for enums are at the top. |
| `tips.py` | Hand-written content for each lesson. `alias` gives Korean nicknames for assembly instance ids. `sim` is a plain-words description of the simulation. `remaining` is section 7 (🧪, photos, curriculum codes). `pending` (draft lessons only) is the list shown in the ⚠️ 초안 banner; the banner is emitted only while the lesson's `status` is not `published`, so it disappears when a published lesson is regenerated. `tips` holds the ✍️ notes, keyed by section (`info`, `objectives`, `curriculum`, `kit`, `misconceptions`, `notes`, `remaining`) or by step id. |

## Adding a lesson

1. Add `('<slug>', '<lab>/<slug>')` to the list at the bottom of `design.py`.
2. Add an entry to `tips.py`:
   - an `alias` for every assembly instance id;
   - `sim`, if the lesson has an experiment with a simulation;
   - `remaining`, and `pending` while the lesson is a draft (from the §13 readiness table in `docs/making-lab-curriculum.md`);
   - tips for each section and step.
3. Run the script. It stops with an assertion if a tip key doesn't match any section or step.
4. Add the lesson to the right table (공개된 수업 / 초안 수업) in `docs/lesson-designs/README.md`. When a draft is published, move its row.

# DocuDoctor UI update

## How to apply
Copy these files over your repo (same paths), then:

    pip install -e .
    pytest
    docudoctor web        # or: uvicorn docudoctor.web:app --reload

    git checkout -b feature/new-ui
    git add .
    git commit -m "Redesign UI, reliable language detection, sound and loading fixes"
    git push -u origin feature/new-ui

## What changed
- `src/docudoctor/web.py`: the 3,000-line HTML string is gone. The page now lives in
  `src/docudoctor/static/` and is assembled at import. All `/api/*` routes are unchanged.
- `src/docudoctor/static/`: `index.html` (markup), `app.css` (design), `app.js` (logic),
  `lang-data.js` (samples, language config, detection scorer).
- `pyproject.toml`: ships `static/*` with the package.
- `tests/test_web.py`: replaced the old intro/audio test (it asserted the old design) with tests
  for the new splash, sound engine, loading states, detection and a newline regression.

## Bugs fixed
- Line numbers always showed 1 and the diff rendered as one block: `'\\n'` was double-escaped.
- Sound only played during an intro that closed before anyone could click; sounds queued while
  the browser had audio suspended; there was no mute control. Now: gesture-unlocked, never queued,
  header toggle, remembered in localStorage.
- Audit/heal had no loading feedback. Now: top progress bar, button spinners, scanning ring,
  skeleton placeholders, stage messages.
- The docstring-style dropdown was silently overwritten on every heal. It is now respected.
- The "Practical execution speed" table was hard-coded; it now follows the detected Big-O.

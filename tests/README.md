# CRM smoke tests (no real data)

The tests use a fake (mocked) Supabase, so nothing touches the live database.

Setup (one time): `pip install playwright`. You also need Google Chrome at `/usr/bin/google-chrome`.

1. Serve the repo: `python3 -m http.server 8765` (run this in the repo root).
2. In this folder, run:
   - `python3 smoke.py index.html`: opens every tab for admin, telecaller and FE, including RM mode.
   - `python3 smoke.py buyers.html` and `python3 smoke.py onboard.html`
   - `VW=360 python3 smoke.py`: same check on a 360 px wide screen. It also flags any sideways overflow.
   - `python3 clickall.py index.html`: taps every button on every tab.
   - `python3 flows.py` and `python3 flows2.py`: test notes history, double tap, delete safety copy, Needs attention links, the drawer and the Back button.
   - `python3 buyer_delete.py`: tests the admin-only delete on the Buyers page (safety copy first).
   - `python3 backup_test.py`: tests the Full backup files.
   - `node wa_signature_test.mjs`: tests the webhook signature logic.

`backup_test.py`, `shot.py` and `realsdk.py` expect the Excel and Supabase libraries downloaded into `../qa/vendor` (see the comments inside each file).

Paths inside the scripts point to `/home/claude/qa`. Change them if you run the tests somewhere else.

`ui.css` (classes starting with `u-` are Home and Buyers) and `ui.js` hold the shared look: colours, spacing, icons and keyboard behaviour for all three pages. `mock.js` uses fictional owners.

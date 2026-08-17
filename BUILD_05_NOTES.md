# Circuit Commons — Production Build 05

This build is a production-hardening pass on the supplied Build 04.

Key fixes:
- Warehouse now has a real Undo system. Undone movement remains counted in the official attempt.
- Completed levels no longer remain selectable as another official scored attempt.
- Power Lines and Automaton use sequential unlocking.
- Scoring efficiency now follows the locked optimal/actual action rule.
- Mission presentation has clearer LIVE ATTEMPT / OBJECTIVE / STATUS treatment.
- City Hub now exposes Position / Connect / Program restoration states.
- Grand Circuit emits explicit stage-start/completion states and stronger transitions.
- Automaton data remains JSON-driven and solver-verifiable; no engine rewrite was performed.

Run:
python -m http.server 8000

Then open:
http://localhost:8000/

Before testing, if you have an older Circuit Commons save, use RESET in the header once so stale progression does not contaminate the new build.

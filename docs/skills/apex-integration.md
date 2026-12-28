# Skill: Blitz inside Apex-NGS

Apex-NGS (`moralesjs-hub/Apex-NGS`, https://apex-ngs-ecru.vercel.app) shows this site in a frame, as its popup and its Blitz page.
A change here is live in Apex as soon as it is deployed.

- `src/lib/apex.ts` holds Apex's address, the lookups at Apex and the check of its messages. `NEXT_PUBLIC_APEX_URL` points at another copy of Apex. It is read when the site is built.
- `next.config.ts` lets only Apex frame this site (`frame-ancestors`).
- `query_ngs_metrics`, `get_fantasy_outlook` and the other lookups in `ApexLookup` ask Apex. Their arguments are declared in `src/blitz/tools.py` there, so change both.
- Messages to Apex: `blitz:ready` once a question can be taken, `blitz:close` when Escape is pressed with nothing open. From Apex: `blitz:ask` with a question.
- Links inside the frame have to open in a new tab.
- Browsers save chats made inside Apex apart from those made here.

The full contract is in `docs/specs/blitz-integration.md` in the Apex repository, with how to run both on one computer.

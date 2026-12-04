---
version: 1
slug: "src"
primary_target: "src"
related_targets: []
---

# Surface: Clinic Edge app shell + patient workspace (apps/web)

Scope: the whole signed-in app (shell, landing/search, patient page, drawer, lock/login, downtime state). Mode: Operate.
Audience/job: nurses and clinical officers on cheap Android tablets and clinic PCs find the right patient, see safety facts, and know the next step — online or offline.
Constraints: PRODUCT.md principles; WCAG 2.1 AA; text+icon for every state; no patient data in browser storage; tablet-first, works on weak hardware.
Approved sketch: .impeccable/mocks/decision/theme-ocean.html (user chose "Ocean Blue" after reviewing a Dribbble-inspired blend and four themes).

## Direction contract
THESIS: The clinic app as calm wayfinding — every screen says who the patient is, what is dangerous, and what to do next; refuses the generic grey admin template and the shouting-colour dashboard.
OWN-WORLD: Light sky-blue page (#d6e4f5) and pale-blue rail (#eaf1fb), white rounded cards (radius 20px), deep blue accent #1d4e89 for active/primary only; yellow #f5c400 reserved for NEXT STEP / act now; red #b3122b reserved for danger; green only for OK/synced; system-ui type, tabular numerals, big bold values with small units, pill tabs and chips.
STORY: Nurse finds the patient in one step (search + recents), reads identity and the red safety band without hunting, sees the yellow next step, scans vital trends and today's plan, trusts the sync/offline state.
FIRST VIEWPORT: Left pale-blue rail (logo, Find patient, Recent with you-are-here outline, Workspace nav, Solo shift/Lock at bottom); top row: node status chip, pill tabs, user; grid: patient card (avatar/photo slot, identity, chips, red safety band, quiet facts, sync pills, visit history) left; NEXT STEP yellow sign top right; vital tiles with trend bars; Today's plan timeline; Pending bars. Phone: bottom tab bar, search-first cards.
FORM: blended direction (Wayfinding next-step sign + Dribbble card language), Ocean Blue theme; seed:bfbf01e6255610d0
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

# Optional design-skill adapters

ThemeWright works without any of these. When `TW integrations` finds one, use it for the role below and record the status in the run. ThemeWright does not bundle or redistribute their content.

| Capability | Look for skill name | Use it for | Do not let it |
|---|---|---|---|
| Frontend Design (Anthropic, Apache-2.0) | `frontend-design` | art direction, distinctive type and composition | push a marketing-page layout onto operational screens |
| Taste (`design-taste-frontend`) | `design-taste-frontend` | anti-generic critique; its app-screen rules; look-and-fix on screenshots | replace the requested theme with its house style |
| UI UX Pro Max (MIT) | `ui-ux-pro-max` | usability/accessibility checklist, chart guidance, palette sanity | veto a style because its data rates it "too playful" for a domain the user chose it for |
| shadcn/ui | `shadcn`, `shadcn-ui` | component conventions in React + shadcn projects | introduce shadcn into a non-React or non-shadcn app |
| Impeccable (Apache-2.0) | `impeccable` | `audit`, `critique`, `polish` passes; anti-pattern detector | remove a theme's defining trait (e.g. its "no gradients"/"no side stripes" bans are fine for Neubrutalism, but not for Aurora's gradient field) |

## Conflict resolution order
1. The user's explicit request and project instructions.
2. The theme spec's identity (intent, characteristics, acceptance).
3. Accessibility and the quality contract (these are never traded away).
4. Optional skill guidance.
When guidance conflicts, apply the higher rule and note the conflict in the report in one line.

## Honesty rules
- Skills installed in another host (Claude Desktop, claude.ai, another machine) are not visible to this run. Report them as missing here.
- "available-used" only if you actually invoked the skill or followed its files during this run.
- If a skill's script cannot run (sandbox, permissions), record `blocked` with the reason and continue.
- Read third-party code before executing it.

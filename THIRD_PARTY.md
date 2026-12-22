# Third-party notices

## Bundled in the sheet view

`skills/sheet-view/dist/sheet-view.js` contains the packages below. Their licence texts are in `skills/sheet-view/dist/THIRD-PARTY-LICENSES.txt`: copy that file together with the bundle. The sheet view itself comes from the MyDocs app by the same author and is published here under this repository's MIT licence.

| Package | License |
|---|---|
| React, React DOM, scheduler (Meta) | MIT |
| zustand | MIT |
| fflate | MIT |
| Lucide icons | ISC |
| Tailwind CSS (generated styles) | MIT |

## Referred to, not bundled

The rest of ThemeWright bundles **no** third-party code or skill content. It only detects and refers to the projects below.

| Project | Relationship | License (as found on disk, 2026-11-02) |
|---|---|---|
| Frontend Design skill (Anthropic) | optional, detected by name `frontend-design` | Apache-2.0 |
| Taste / `design-taste-frontend` | optional, detected by name | no license file found in the copy inspected; not redistributed |
| UI UX Pro Max (nextlevelbuilder) | optional, detected by name `ui-ux-pro-max` | MIT |
| Impeccable (Paul Bakaus) | optional, detected by name `impeccable` | Apache-2.0 |
| shadcn/ui | design conventions referenced in docs | MIT |
| axe-core (Deque) | devDependency for verification only | MPL-2.0 |
| Playwright (Microsoft) | devDependency for verification only | Apache-2.0 |

Font names (Inter, Archivo, Manrope, Nunito Sans, Charter) appear only as CSS font-family preferences with system fallbacks; no font files are shipped with the skill. The fixture app, which is not part of the plugin's themes, self-hosts Latin subsets of Bowlby One and Rubik (SIL Open Font License 1.1, texts in `fixture/fonts/OFL.txt`).

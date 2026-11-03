# Preference memory

Layers (weakest → strongest): toolkit defaults (`presets/defaults.json`) → personal (`~/.config/themewright/preferences.json`, or `$THEMEWRIGHT_HOME`) → project (`<project>/.themewright/preferences.json`). An explicit instruction in the current request beats all of them.

Each record: `key`, `value`, `level`, optional `theme` / `component` scope, `explicit` (true) or inferred (false), `source`, `createdAt`, `supersedes` / `supersededBy`.

- Only explicit records act as defaults. Inferred records (`--inferred`) are shown as tentative and never override an explicit one.
- "for this project" (or nothing said) → project level. Personal level only when the user says it applies to all their projects.
- Project records never leave the project folder. Personal records never contain project names, paths or account ids.

```bash
TW prefs list                                   # all active records with provenance
TW prefs effective --theme glass --component buttons
TW prefs set geometry.radius "smaller (6/8/10)" # project, explicit
TW prefs set selection.defaultSingle aurora --personal
TW prefs set density compact --inferred         # tentative
TW prefs forget geometry.radius
TW prefs reset --level project
TW prefs import creator --personal              # opt-in creator preset
```
Keys in use: `selection.defaultSingle`, `geometry.radius|border|elevation`, `typography`, `density`, `motion`, `palette`, `style`, `note`. Free text values are interpreted by the agent and recorded in the run contract.

# repositories/

Data access only: every Supabase query lives here, one file per table.

Planned (filled in with the data modules):

| File | Table |
| --- | --- |
| `translations.repository.js` | `translations` |
| `savedPhrases.repository.js` | `saved_phrases` |
| `preferences.repository.js` | `user_preferences` |
| `profiles.repository.js` | `profiles` |
| `usageLogs.repository.js` | `usage_logs` |

Services call repositories; controllers never do.

# Top features

Run against `bun run dev -p 3200` on a seeded local database, as the `verify` skill
(`.claude/skills/verify/SKILL.md`) starts it. No Clerk, Stripe or OpenAI keys needed.

| Feature              | Check                                                                                | Expect                                                                               |
| -------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Search a drug        | `curl -s 'localhost:3200/api/search?query=ibuprofen'`                                | `"success":true`; `remedies` starts with `White Willow Bark`, `similarityScore` 0.78 |
| Refuse to map a drug | `curl -s 'localhost:3200/api/search?query=warfarin'`                                 | `"remedies":[]` with `"refused":{"reason":"never-mapped",...}`                       |
| Look up interactions | `curl -s 'localhost:3200/api/interactions?substance=warfarin'`                       | rows with `substanceB` `Warfarin`, the first `Ginkgo Biloba`, `"severity":"severe"`  |
| Open a remedy        | `curl -s localhost:3200/remedy/<id from a search> \| grep -o '<title>[^<]*</title>'` | `<title>White Willow Bark</title>` for the first ibuprofen result                    |
| See the plans        | `curl -s localhost:3200/pricing \| grep -o '<title>[^<]*</title>'`                   | `<title>Pricing \| Remedi</title>`                                                   |

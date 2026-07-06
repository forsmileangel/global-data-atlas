# Global Data Atlas data-src

`data-src/` is the future source-of-truth layer for reviewed data. Build output should eventually be derived from this folder, not from AI research notes directly.

Current status:

- `companies.json` is the reviewed company registry seed.
- `segments.json` defines the v2 segment taxonomy.
- `sentinels.json` stores planned validation guardrails for future share-derived country data.
- `research/inbox/` is intentionally outside this folder's reviewed data path.

Hard rule: research output must be reviewed before it is copied into `data-src/`.

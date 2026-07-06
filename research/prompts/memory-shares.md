# Memory Segment Share Research Prompt

Find public, source-backed company share data for DRAM, NAND Flash, and HBM.

Rules:

- Do not use paid-only figures.
- Do not invent or infer percentages.
- Every number must include a public URL, publisher, title, date if available, and accessed date.
- Use `companyId` values from `data-src/companies.json`; put unknown companies in `newCompanies`.
- Output to `research/inbox/` only. Do not edit `data-src/`.
- If no public source supports a segment, mark the segment as blocked instead of guessing.

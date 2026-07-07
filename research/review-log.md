# Research Review Log — memory segment shares

Round 1 · research produced 2026-07-07 (Opus 4.8) · **awaiting user 100% spot-check**

Per V2-PLAN §2.3 / V2.2-PLAN Stage A2: every figure below must be checked against its source
(URL opens + page supports the number + period/basis consistent). Mark each verdict `OK` / `FAIL`.
If any single table has >20% failed lines, reject that table and re-run its prompt.

Each table is **single-source**, so the whole spot-check needs opening just **2 pages**
(DRAM + NAND). HBM opens none — it is blocked (see below).

---

## Table 1 — DRAM (`research/inbox/memory/dram.shares.json`)

Source (open this once): TrendForce, "Price Rally Drives 4Q25 DRAM Revenue Up 29.4%; Samsung Regains No. 1 Market Share", 2026-02-26
https://www.trendforce.com/presscenter/news/20260226-12937.html
Period: **4Q25** · Basis: **revenue** · Stated total market: US$53.58B

| companyId | pct | how the source supports it | verdict |
|---|---|---|---|
| samsung-electronics | 36.0 | stated verbatim ("market share...to 36%", rev $19.30B) | ⬜ |
| sk-hynix | 32.1 | stated verbatim ("32.1%", rev $17.22B) | ⬜ |
| micron | 22.4 | stated verbatim ("22.4%", rev $11.98B) | ⬜ |
| nanya | 1.8 | derived: stated rev $970M ÷ stated $53.58B total = 1.81% | ⬜ |
| winbond | 0.6 | derived: stated rev $297M ÷ stated $53.58B total = 0.55% | ⬜ |
| othersPct | 7.1 | PSMC ($33M) + Chinese/other makers not broken out | ⬜ |

byHQ result → KOR 68.1 · USA 22.4 · TWN 2.4

**Decision point [審] D1 — CXMT / CHN:** TrendForce does not break out CXMT or any Chinese
DRAM vendor in this release, so DRAM CHN = 0. At merge this fails TWO sentinels:
`dram-chn-positive` (CHN min 0.1) and `memory-must-include-cxmt`. No verifiable free source
for CXMT's 4Q25 DRAM revenue share was found; a number was NOT invented. Choose one:
- (a) relax/remove both CXMT sentinels until a verifiable CXMT source exists, or
- (b) supply a source that breaks out CXMT's DRAM share for a consistent period, or
- (c) accept CHN=0 for DRAM this round (sentinels stay red → merge blocked until (a) or (b)).

**Decision point [審] D2 — derived small-player %:** Are you OK with nanya/winbond shares
being computed as (stated revenue ÷ stated total) from the same release? If not, they move
to othersPct and TWN drops off the DRAM map.

---

## Table 2 — NAND (`research/inbox/memory/nand.shares.json`)

Source (open this once): TrendForce, "Combined Revenue of Top Five Global NAND Flash Suppliers Rose by 83.7% QoQ for 1Q26...", 2026-05-25
https://www.trendforce.com/presscenter/news/20260525-13058.html
Period: **1Q26** · Basis: **revenue**

| companyId | pct | how the source supports it | verdict |
|---|---|---|---|
| samsung-electronics | 31.6 | stated verbatim ("28 to 31.6%", rev $13.51B) | ⬜ |
| sk-hynix | 17.6 | stated as "SK hynix Group" (incl Solidigm), rev $7.53B | ⬜ |
| kioxia | 13.9 | stated ("US$5.96B", 13.9%) | ⬜ |
| micron | 13.9 | stated ("US$5.95B", 13.9%) | ⬜ |
| sandisk | 13.9 | stated ("matched Micron's at US$5.95B", 13.9%) | ⬜ |
| othersPct | 9.1 | YMTC + other Chinese/smaller makers not broken out | ⬜ |

byHQ result → KOR 49.2 · JPN 13.9 · USA 27.8 (NAND KOR sentinel [30,60] ✓)

**Decision point [審] D3 — Solidigm byHQ:** TrendForce reports "SK hynix Group" 17.6% as one
figure that includes Solidigm (legal HQ USA, parent SK hynix KOR). This table counts the whole
17.6% under sk-hynix → KOR. The source does not publish the split, so it can't be separated
without inventing. Confirm KOR attribution, or decide otherwise.

---

## Table 3 — HBM (`research/inbox/memory/hbm.shares.json`) — **BLOCKED**

No qualifying source. HBM basis is "revenue"; no free openable source gives quarterly HBM
revenue share. TrendForce HBM reports are paid; Counterpoint's HBM page is paywalled. The only
openable free figure is Q2 2025 **bit-shipment** share (SK hynix 62 / Micron 21 / Samsung 17,
Counterpoint via marklapedus.substack.com) — wrong basis, wrong period, kept as reference only.

**Decision point [審] D4 — HBM:** (1) authorize a paid TrendForce HBM report for revenue share,
or (2) accept bit-share basis for HBM (changes the segment's declared basis in segments.json),
or (3) ship memory with DRAM+NAND only this round — the UI shows only built segments, so the
HBM tab simply won't appear until unblocked. Recommended: **(3)** now, revisit HBM next round.

---

## If approved: merge steps (A3, [C])

1. If D1 resolved via (a): edit `data-src/sentinels.json` to relax/remove `dram-chn-positive`
   and `memory-must-include-cxmt` (record reason). If via (b): add CXMT entry + source to the
   DRAM table first.
2. Copy the approved table(s) from `research/inbox/memory/` to `data-src/memory/`
   (strip the `newCompanies`/`blocked`/`referenceOnly` review-only fields — data-src ShareTables
   only carry the schema fields).
3. `npm run data` → G1–G15. Expect green once D1 is resolved.
4. `npm run link-check`, `npm run build`, preview `/industry/memory` — confirm DRAM/NAND tabs
   render, numbers match this log, tooltips cite TrendForce.

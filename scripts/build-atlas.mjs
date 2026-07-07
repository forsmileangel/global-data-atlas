#!/usr/bin/env node
/**
 * data-src/ -> public/data/{industry}/countries.json + public/data/build-info.json
 *
 * Canonical type definitions: src/lib/shares.ts (ShareTable/SourceRef/SegmentCountrySummary/BuildInfo/...).
 * This script only reads data-src/ + world.geo.json and never touches public/data/world.geo.json,
 * public/data/countries.json or public/data/country/ (legacy power-atlas data lives there).
 *
 * CLI: node scripts/build-atlas.mjs [--strict] [--allow-shrink]
 *        [--src <dir>] [--out <dir>] [--geo <file>] [--stage <dir>] [--now <YYYY-MM-DD>]
 */
import { readFileSync, readdirSync } from 'node:fs'
import { mkdir, rm, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// ---------------------------------------------------------------- CLI

function parseArgs(argv) {
  const args = { strict: false, allowShrink: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--strict') args.strict = true
    else if (a === '--allow-shrink') args.allowShrink = true
    else if (a === '--src') args.src = argv[++i]
    else if (a === '--out') args.out = argv[++i]
    else if (a === '--geo') args.geo = argv[++i]
    else if (a === '--stage') args.stage = argv[++i]
    else if (a === '--now') args.now = argv[++i]
  }
  return args
}

const cli = parseArgs(process.argv.slice(2))
const SRC = path.resolve(cli.src ?? path.join(ROOT, 'data-src'))
const OUT = path.resolve(cli.out ?? path.join(ROOT, 'public', 'data'))
const GEO = path.resolve(cli.geo ?? path.join(ROOT, 'public', 'data', 'world.geo.json'))
const STAGE = path.resolve(cli.stage ?? path.join(ROOT, 'scripts', '.stage-atlas'))
const NOW = cli.now ? new Date(`${cli.now}T00:00:00Z`) : new Date()
const STRICT = cli.strict
const ALLOW_SHRINK = cli.allowShrink

// public/data top-level entries a new industry directory must never collide with
const RESERVED_NAMES = new Set(['country', 'world.geo.json', 'countries.json', 'build-info.json'])

// ---------------------------------------------------------------- Reporter
// `[Gn] message` prefix is the fixtures assertion contract — do not change the format.

const errors = []
const warnings = []
function gateFail(gate, msg) {
  errors.push(`[${gate}] ${msg}`)
}
function gateWarn(gate, msg) {
  warnings.push(`[${gate}] ${msg}`)
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function round1(v) {
  return Math.round(v * 10) / 10
}

function readJson(file) {
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch (err) {
    gateFail('G1', `${path.relative(ROOT, file)}: cannot read file (${err.message})`)
    return null
  }
  text = text.replace(/^﻿/, '')
  try {
    return JSON.parse(text)
  } catch (err) {
    gateFail('G1', `${path.relative(ROOT, file)}: JSON parse error (${err.message})`)
    return null
  }
}

function quarterIndex(asOf) {
  const m = /^(\d{4})Q([1-4])$/.exec(asOf ?? '')
  if (!m) return null
  return Number(m[1]) * 4 + (Number(m[2]) - 1)
}

function nowQuarterIndex(date) {
  const y = date.getUTCFullYear()
  const q = Math.floor(date.getUTCMonth() / 3) + 1
  return y * 4 + (q - 1)
}

// ---------------------------------------------------------------- Sentinel schema (G1) + shape dispatch (G8)

const SENTINEL_SHAPES = {
  mustInclude: ['id', 'companyId'],
  coverage: ['id', 'scope', 'minCountries'],
  minSum: ['id', 'segment', 'countries', 'minSum'],
  segmentRange: ['id', 'segment', 'country', 'min', 'max'],
  industryRange: ['id', 'industry', 'country', 'min', 'max'],
}

function classifySentinel(rule) {
  if ('companyId' in rule) return 'mustInclude'
  if ('scope' in rule && 'minCountries' in rule) return 'coverage'
  if ('countries' in rule && 'minSum' in rule) return 'minSum'
  if ('segment' in rule && 'country' in rule) return 'segmentRange'
  if ('industry' in rule && 'country' in rule) return 'industryRange'
  return null
}

function validateSentinelsSchema(rules, ctx) {
  const seenIds = new Set()
  for (const [i, rule] of rules.entries()) {
    const p = `data-src/sentinels.json rules[${i}]`
    if (typeof rule.id !== 'string' || !rule.id) {
      gateFail('G1', `${p}.id is required`)
      continue
    }
    if (seenIds.has(rule.id)) gateFail('G1', `${p}.id "${rule.id}" is duplicated`)
    seenIds.add(rule.id)

    const shape = classifySentinel(rule)
    if (!shape) {
      gateFail('G1', `${p} ("${rule.id}") does not match any known sentinel shape`)
      continue
    }

    const allowedFields = new Set(SENTINEL_SHAPES[shape])
    for (const key of Object.keys(rule)) {
      if (!allowedFields.has(key)) {
        gateFail('G1', `${p} ("${rule.id}") has unknown field "${key}" for shape ${shape} — possible typo`)
      }
    }

    if (shape === 'mustInclude' && !ctx.companiesById.has(rule.companyId)) {
      gateFail('G1', `${p} ("${rule.id}") references unknown companyId "${rule.companyId}"`)
    }
    if ((shape === 'segmentRange' || shape === 'minSum') && !ctx.segmentIndex.has(rule.segment)) {
      gateFail('G1', `${p} ("${rule.id}") references unknown segment "${rule.segment}"`)
    }
    if (shape === 'industryRange' && !ctx.industryIds.has(rule.industry)) {
      gateFail('G1', `${p} ("${rule.id}") references unknown industry "${rule.industry}"`)
    }
    if (shape === 'minSum' && (!Array.isArray(rule.countries) || rule.countries.length === 0)) {
      gateFail('G1', `${p} ("${rule.id}").countries must be a non-empty array`)
    }
  }
}

// ---------------------------------------------------------------- Table-level gates

function checkTableSchema(entry, ctx) {
  const { industryId, file, table } = entry
  if (!isObject(table)) {
    gateFail('G1', `${file}: must be an object`)
    return
  }
  if (table.industry !== industryId) {
    gateFail('G1', `${file}: industry "${table.industry}" does not match directory "${industryId}"`)
  }
  if (typeof table.segment !== 'string' || !table.segment) {
    gateFail('G1', `${file}: segment is required`)
  } else {
    const segDef = ctx.segmentIndex.get(table.segment)
    if (!segDef) gateFail('G1', `${file}: segment "${table.segment}" is not in segments.json registry`)
    else if (segDef.industryId !== industryId) {
      gateFail('G1', `${file}: segment "${table.segment}" belongs to industry "${segDef.industryId}", not "${industryId}"`)
    }
    const key = `${industryId}/${table.segment}`
    if (ctx.seenSegmentTables.has(key)) {
      gateFail('G1', `${file}: duplicate table for segment "${table.segment}" (already defined in ${ctx.seenSegmentTables.get(key)})`)
    } else {
      ctx.seenSegmentTables.set(key, file)
    }
  }
  if (!['revenue', 'capacity', 'bit'].includes(table.basis)) {
    gateFail('G1', `${file}: basis must be revenue|capacity|bit`)
  }
  if (typeof table.asOf !== 'string' || !/^\d{4}Q[1-4]$/.test(table.asOf)) {
    gateFail('G1', `${file}: asOf must match YYYYQn`)
  }
  if (!Array.isArray(table.entries) || table.entries.length === 0) {
    gateFail('G1', `${file}: entries must be a non-empty array`)
  } else {
    const seenCompanyIds = new Set()
    for (const [i, e] of table.entries.entries()) {
      const p = `${file}.entries[${i}]`
      if (typeof e.companyId !== 'string' || !e.companyId) {
        gateFail('G1', `${p}.companyId is required`)
        continue
      }
      if (seenCompanyIds.has(e.companyId)) {
        gateFail('G1', `${p}.companyId "${e.companyId}" appears more than once in this table (would double-count its HQ share)`)
        continue
      }
      seenCompanyIds.add(e.companyId)
      const company = ctx.companiesById.get(e.companyId)
      if (!company) {
        gateFail('G1', `${p}.companyId "${e.companyId}" is not registered in data-src/companies.json`)
        continue
      }
      if (!Array.isArray(company.industries) || !company.industries.includes(industryId)) {
        gateFail('G1', `${p}.companyId "${e.companyId}" (industries: ${JSON.stringify(company.industries ?? [])}) does not include "${industryId}"`)
      }
      if (typeof company.hqCountry !== 'string' || !/^[A-Z]{3}$/.test(company.hqCountry)) {
        gateFail('G1', `${p}.companyId "${e.companyId}" has invalid hqCountry in companies.json`)
      }
      if (typeof e.pct !== 'number' || !Number.isFinite(e.pct) || e.pct <= 0 || e.pct > 100) {
        gateFail('G1', `${p}.pct must be a finite number in (0,100]`)
      }
    }
  }
  if (typeof table.othersPct !== 'number' || !Number.isFinite(table.othersPct) || table.othersPct < 0 || table.othersPct > 100) {
    gateFail('G1', `${file}.othersPct must be 0-100`)
  }
  if (!['high', 'medium', 'low'].includes(table.confidence)) {
    gateFail('G1', `${file}: confidence must be high|medium|low`)
  }
}

function checkTableSources(entry) {
  const { file, table } = entry
  if (!Array.isArray(table.sources) || table.sources.length === 0) {
    gateFail('G4', `${file}: sources must have at least 1 entry`)
    return
  }
  const institutionalKinds = new Set(['research', 'official', 'filing'])
  let hasInstitutional = false
  for (const [i, src] of table.sources.entries()) {
    const p = `${file}.sources[${i}]`
    if (typeof src.publisher !== 'string' || !src.publisher.trim()) gateFail('G4', `${p}.publisher is required`)
    if (!['official', 'filing', 'research', 'wiki', 'news', 'gov'].includes(src.kind)) {
      gateFail('G4', `${p}.kind is invalid`)
    } else if (institutionalKinds.has(src.kind)) {
      hasInstitutional = true
    }
    if (typeof src.accessed !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(src.accessed)) {
      gateFail('G4', `${p}.accessed must be YYYY-MM-DD`)
    }
    try {
      const url = new URL(src.url)
      if (!['http:', 'https:'].includes(url.protocol)) gateFail('G4', `${p}.url must use http or https`)
    } catch {
      gateFail('G4', `${p}.url must be a valid URL`)
    }
  }
  if (!hasInstitutional) {
    gateFail('G4', `${file}: sources must include at least one source with kind research|official|filing`)
  }
}

function checkTableSum(entry) {
  const { file, table } = entry
  if (!Array.isArray(table.entries) || typeof table.othersPct !== 'number') return
  const sum = table.entries.reduce((acc, e) => acc + (Number.isFinite(e.pct) ? e.pct : 0), table.othersPct)
  const rounded = round1(sum)
  if (rounded < 97 || rounded > 103) {
    gateFail('G6', `${file}: entries + othersPct sum to ${rounded} (expected 97-103)`)
  }
}

function checkTableFreshness(entry, nowDate, strict) {
  const { file, table } = entry
  const qi = quarterIndex(table.asOf)
  if (qi === null) return // already failed G1 schema check
  const diff = nowQuarterIndex(nowDate) - qi
  if (diff > 8) {
    const msg = `${file}: asOf "${table.asOf}" is ${diff} quarters old (>8)`
    if (strict) gateFail('G9', msg)
    else gateWarn('G9', msg)
  }
}

// ---------------------------------------------------------------- Derivation (pure functions)

function deriveSegment(table, companiesById) {
  const shareByHQMap = new Map()
  const topCompanies = []
  for (const e of table.entries) {
    const company = companiesById.get(e.companyId)
    if (!company) continue // defensive; G1 already fails this case
    const hq = company.hqCountry
    shareByHQMap.set(hq, (shareByHQMap.get(hq) ?? 0) + e.pct)
    topCompanies.push({ companyId: e.companyId, name: company.name, hqCountry: hq, pct: e.pct })
  }
  const shareByHQ = Object.fromEntries(
    [...shareByHQMap.entries()]
      .map(([iso3, pct]) => [iso3, round1(pct)])
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  )
  topCompanies.sort((a, b) => b.pct - a.pct || a.companyId.localeCompare(b.companyId))

  return {
    basis: table.basis,
    asOf: table.asOf,
    confidence: table.confidence,
    shareByHQ,
    othersPct: round1(table.othersPct),
    topCompanies,
    companyCount: table.entries.length,
    sources: table.sources,
  }
}

function buildIndustryArtifact(industryId, entriesForIndustry, companiesById, generated, segmentIndex) {
  const orderedSegIds = [...segmentIndex.entries()]
    .filter(([, def]) => def.industryId === industryId)
    .map(([segId]) => segId)
  const segments = {}
  for (const segId of orderedSegIds) {
    const entry = entriesForIndustry.find((t) => t.table.segment === segId)
    if (!entry) continue
    segments[segId] = deriveSegment(entry.table, companiesById)
  }
  return { generated, industry: industryId, segments }
}

// ---------------------------------------------------------------- Artifact-level gates

function checkGeoRenderable(artifactsByIndustry, geoIso3, buildInfo) {
  const unrendered = new Set()
  for (const artifact of Object.values(artifactsByIndustry)) {
    for (const seg of Object.values(artifact.segments)) {
      for (const iso3 of Object.keys(seg.shareByHQ)) {
        if (!geoIso3.has(iso3)) unrendered.add(iso3)
      }
    }
  }
  for (const iso3 of unrendered) {
    gateWarn('G2', `${iso3} has share data but is not present in world.geo.json (will not render on the map)`)
  }
  buildInfo.unrenderedCountries = [...unrendered].sort()
}

function segmentSummary(artifactsByIndustry, segId) {
  for (const artifact of Object.values(artifactsByIndustry)) {
    if (artifact.segments[segId]) return artifact.segments[segId]
  }
  return null
}

function checkSegmentRange(rule, artifactsByIndustry) {
  const seg = segmentSummary(artifactsByIndustry, rule.segment)
  if (!seg) return // segment not yet built, skip
  const v = seg.shareByHQ[rule.country] ?? 0
  if (typeof rule.min === 'number' && v < rule.min) {
    gateFail('G8', `${rule.id}: ${rule.country} in ${rule.segment} = ${v} < min ${rule.min}`)
  }
  if (typeof rule.max === 'number' && v > rule.max) {
    gateFail('G8', `${rule.id}: ${rule.country} in ${rule.segment} = ${v} > max ${rule.max}`)
  }
}

function checkIndustryRange(rule, artifactsByIndustry) {
  const artifact = artifactsByIndustry[rule.industry]
  if (!artifact) return
  const segs = Object.values(artifact.segments)
  if (segs.length === 0) return
  const values = segs.map((s) => s.shareByHQ[rule.country] ?? 0)
  if (typeof rule.min === 'number') {
    const maxV = Math.max(...values)
    if (maxV < rule.min) gateFail('G8', `${rule.id}: ${rule.country} in ${rule.industry} max-across-segments ${maxV} < min ${rule.min}`)
  }
  if (typeof rule.max === 'number') {
    const overMax = values.find((v) => v > rule.max)
    if (overMax !== undefined) gateFail('G8', `${rule.id}: ${rule.country} in ${rule.industry} = ${overMax} > max ${rule.max}`)
  }
}

function checkMinSum(rule, artifactsByIndustry) {
  const seg = segmentSummary(artifactsByIndustry, rule.segment)
  if (!seg) return
  const sum = round1(rule.countries.reduce((acc, c) => acc + (seg.shareByHQ[c] ?? 0), 0))
  if (sum < rule.minSum) {
    gateFail('G8', `${rule.id}: sum of ${rule.countries.join('+')} in ${rule.segment} = ${sum} < minSum ${rule.minSum}`)
  }
}

function checkCoverage(rule, artifactsByIndustry) {
  for (const [industryId, artifact] of Object.entries(artifactsByIndustry)) {
    const segs = Object.values(artifact.segments)
    if (segs.length === 0) continue
    const countries = new Set()
    for (const seg of segs) for (const iso3 of Object.keys(seg.shareByHQ)) countries.add(iso3)
    if (countries.size < rule.minCountries) {
      gateFail('G8', `${rule.id}: ${industryId} covers ${countries.size} countries < minCountries ${rule.minCountries}`)
    }
  }
}

function checkMustInclude(rule, artifactsByIndustry, companiesById) {
  const company = companiesById.get(rule.companyId)
  if (!company) return // G1 already flags unknown companyId
  const relevantIndustries = (company.industries ?? []).filter((ind) => artifactsByIndustry[ind])
  if (relevantIndustries.length === 0) return // not yet built
  const found = relevantIndustries.some((ind) =>
    Object.values(artifactsByIndustry[ind].segments).some((seg) =>
      seg.topCompanies.some((tc) => tc.companyId === rule.companyId)
    )
  )
  if (!found) {
    gateFail('G8', `${rule.id}: companyId "${rule.companyId}" must appear in at least one built segment of ${relevantIndustries.join(',')}`)
  }
}

function checkSentinels(rules, artifactsByIndustry, companiesById) {
  for (const rule of rules) {
    const shape = classifySentinel(rule)
    if (shape === 'mustInclude') checkMustInclude(rule, artifactsByIndustry, companiesById)
    else if (shape === 'coverage') checkCoverage(rule, artifactsByIndustry)
    else if (shape === 'minSum') checkMinSum(rule, artifactsByIndustry)
    else if (shape === 'segmentRange') checkSegmentRange(rule, artifactsByIndustry)
    else if (shape === 'industryRange') checkIndustryRange(rule, artifactsByIndustry)
    // unknown shapes already failed in validateSentinelsSchema (G1)
  }
}

function checkDiffGuard(industryId, prevArtifact, nextArtifact, allowShrink) {
  if (!prevArtifact) return // first run for this industry, skip
  const prevSegs = Object.keys(prevArtifact.segments ?? {})
  const nextSegs = new Set(Object.keys(nextArtifact.segments ?? {}))
  const disappeared = prevSegs.filter((s) => !nextSegs.has(s))
  if (disappeared.length > 0 && !allowShrink) {
    gateFail('G13', `${industryId}: segment(s) ${disappeared.join(',')} present in previous build are missing in this build`)
  }

  const prevCountries = new Set()
  for (const seg of Object.values(prevArtifact.segments ?? {})) {
    for (const iso3 of Object.keys(seg.shareByHQ ?? {})) prevCountries.add(iso3)
  }
  const nextCountries = new Set()
  for (const seg of Object.values(nextArtifact.segments ?? {})) {
    for (const iso3 of Object.keys(seg.shareByHQ ?? {})) nextCountries.add(iso3)
  }
  if (prevCountries.size > 0 && !allowShrink) {
    const minAllowed = Math.max(prevCountries.size - 2, Math.ceil(prevCountries.size * 0.8))
    if (nextCountries.size < minAllowed) {
      gateFail('G13', `${industryId}: country coverage ${nextCountries.size} < minimum allowed ${minAllowed} (previous ${prevCountries.size})`)
    }
  }

  for (const [segId, prevSeg] of Object.entries(prevArtifact.segments ?? {})) {
    const nextSeg = nextArtifact.segments?.[segId]
    if (!nextSeg) continue // already reported above
    if (!allowShrink && nextSeg.companyCount < prevSeg.companyCount * 0.5) {
      gateFail('G13', `${industryId}/${segId}: companyCount ${nextSeg.companyCount} < 50% of previous ${prevSeg.companyCount}`)
    }
  }
}

// ---------------------------------------------------------------- Staged atomic write (G15)

async function renameWithRetry(src, dst, attempts = 5) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      await rename(src, dst)
      return
    } catch (err) {
      lastErr = err
      if (i < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** i))
    }
  }
  throw lastErr
}

async function commitStage(stageDir, outDir, industryIds) {
  await mkdir(outDir, { recursive: true })
  for (const industryId of industryIds) {
    const srcPath = path.join(stageDir, industryId)
    const dstPath = path.join(outDir, industryId)
    await rm(dstPath, { recursive: true, force: true })
    await renameWithRetry(srcPath, dstPath)
  }
  const stageBuildInfo = path.join(stageDir, 'build-info.json')
  const outBuildInfo = path.join(outDir, 'build-info.json')
  await rm(outBuildInfo, { force: true })
  await renameWithRetry(stageBuildInfo, outBuildInfo)
}

// ---------------------------------------------------------------- main

function reportAndExit() {
  console.error('build-atlas failed:')
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}

async function main() {
  await rm(STAGE, { recursive: true, force: true })
  await mkdir(STAGE, { recursive: true })

  const companiesRaw = readJson(path.join(SRC, 'companies.json'))
  const segmentsRaw = readJson(path.join(SRC, 'segments.json'))
  const sentinelsRaw = readJson(path.join(SRC, 'sentinels.json'))
  let geoJson = null
  try {
    geoJson = JSON.parse(readFileSync(GEO, 'utf8').replace(/^﻿/, ''))
  } catch (err) {
    gateFail('G1', `cannot read geo file ${path.relative(ROOT, GEO)}: ${err.message}`)
  }

  const companies = Array.isArray(companiesRaw?.companies) ? companiesRaw.companies : []
  const companiesById = new Map(companies.map((c) => [c.id, c]))
  for (const [i, c] of companies.entries()) {
    const p = `data-src/companies.json companies[${i}]`
    if (typeof c.id !== 'string' || !c.id) gateFail('G1', `${p}.id is required`)
    if (typeof c.hqCountry !== 'string' || !/^[A-Z]{3}$/.test(c.hqCountry)) gateFail('G1', `${p}.hqCountry must be ISO-3`)
    if (!Array.isArray(c.industries)) gateFail('G1', `${p}.industries must be an array`)
  }

  const registryIndustries = Array.isArray(segmentsRaw?.industries) ? segmentsRaw.industries : []
  const industryIds = new Set(registryIndustries.map((i) => i.id))
  const segmentIndex = new Map()
  for (const industry of registryIndustries) {
    if (RESERVED_NAMES.has(industry.id)) {
      gateFail('G1', `data-src/segments.json: industry id "${industry.id}" collides with a reserved public/data name`)
    }
    for (const seg of industry.segments ?? []) {
      if (segmentIndex.has(seg.id)) gateFail('G1', `data-src/segments.json: duplicate segment id "${seg.id}"`)
      segmentIndex.set(seg.id, { industryId: industry.id, basis: seg.basis, label: seg.label })
    }
  }

  const sentinels = Array.isArray(sentinelsRaw?.rules) ? sentinelsRaw.rules : []
  validateSentinelsSchema(sentinels, { companiesById, segmentIndex, industryIds })

  // scan data-src/{industry}/*.shares-like.json (skip *.example.json)
  const tables = []
  const seenSegmentTables = new Map()
  let dirEntries = []
  try {
    dirEntries = readdirSync(SRC, { withFileTypes: true })
  } catch (err) {
    gateFail('G1', `cannot read data-src directory: ${err.message}`)
  }
  for (const entry of [...dirEntries].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue
    const dirName = entry.name
    const dirPath = path.join(SRC, dirName)
    if (!industryIds.has(dirName)) {
      let hasJson = false
      try {
        hasJson = readdirSync(dirPath).some((f) => f.endsWith('.json'))
      } catch {
        /* not a readable dir, ignore */
      }
      if (hasJson) gateFail('G1', `data-src/${dirName}/ is not a registered industry (check segments.json)`)
      continue
    }
    let files = []
    try {
      files = readdirSync(dirPath)
        .filter((f) => f.endsWith('.json') && !f.endsWith('.example.json'))
        .sort()
    } catch {
      /* ignore */
    }
    for (const fileName of files) {
      const filePath = path.join(dirPath, fileName)
      const relFile = `data-src/${dirName}/${fileName}`
      const table = readJson(filePath)
      if (!table) continue
      tables.push({ industryId: dirName, file: relFile, table })
    }
  }

  // table-level gates (schema first, then everything else — all gates run, no fail-fast)
  const ctx = { companiesById, segmentIndex, seenSegmentTables }
  for (const entry of tables) checkTableSchema(entry, ctx)
  for (const entry of tables) {
    checkTableSources(entry)
    checkTableSum(entry)
    checkTableFreshness(entry, NOW, STRICT)
  }

  // derive artifacts regardless of errors so far, so G8/G13 can report in the same run
  const generated = NOW.toISOString().slice(0, 10)
  const tablesByIndustry = new Map()
  for (const entry of tables) {
    if (!tablesByIndustry.has(entry.industryId)) tablesByIndustry.set(entry.industryId, [])
    tablesByIndustry.get(entry.industryId).push(entry)
  }
  const artifactsByIndustry = {}
  const builtIndustryIds = []
  for (const [industryId, entriesForIndustry] of tablesByIndustry) {
    const artifact = buildIndustryArtifact(industryId, entriesForIndustry, companiesById, generated, segmentIndex)
    if (Object.keys(artifact.segments).length > 0) {
      artifactsByIndustry[industryId] = artifact
      builtIndustryIds.push(industryId)
    }
  }
  const skippedIndustries = [...industryIds].filter((id) => !artifactsByIndustry[id]).sort()
  const missingSegments = [...segmentIndex.keys()]
    .filter((segId) => {
      const def = segmentIndex.get(segId)
      return !artifactsByIndustry[def.industryId]?.segments[segId]
    })
    .sort()

  const geoIso3 = new Set((geoJson?.features ?? []).map((f) => f?.properties?.iso3).filter(Boolean))
  const buildInfo = {
    generated,
    strict: STRICT,
    allowShrink: ALLOW_SHRINK,
    counts: {
      industries: industryIds.size,
      tablesLoaded: tables.length,
      segmentsBuilt: Object.values(artifactsByIndustry).reduce((acc, a) => acc + Object.keys(a.segments).length, 0),
      companiesReferenced: new Set(tables.flatMap((e) => (Array.isArray(e.table.entries) ? e.table.entries : []).map((x) => x.companyId))).size,
      countries: new Set(
        Object.values(artifactsByIndustry).flatMap((a) => Object.values(a.segments).flatMap((s) => Object.keys(s.shareByHQ)))
      ).size,
    },
    perIndustry: Object.fromEntries(
      Object.entries(artifactsByIndustry).map(([id, artifact]) => [
        id,
        {
          segments: Object.keys(artifact.segments),
          countries: new Set(Object.values(artifact.segments).flatMap((s) => Object.keys(s.shareByHQ))).size,
        },
      ])
    ),
    missingSegments,
    unrenderedCountries: [],
    skippedIndustries,
    warnings: [],
  }

  checkGeoRenderable(artifactsByIndustry, geoIso3, buildInfo)
  checkSentinels(sentinels, artifactsByIndustry, companiesById)

  for (const industryId of builtIndustryIds) {
    let prevArtifact = null
    try {
      prevArtifact = JSON.parse(readFileSync(path.join(OUT, industryId, 'countries.json'), 'utf8'))
    } catch {
      prevArtifact = null // first run for this industry
    }
    checkDiffGuard(industryId, prevArtifact, artifactsByIndustry[industryId], ALLOW_SHRINK)
  }

  if (errors.length > 0) {
    reportAndExit()
    return
  }

  buildInfo.warnings = [...warnings]

  for (const industryId of builtIndustryIds) {
    const industryStageDir = path.join(STAGE, industryId)
    await mkdir(industryStageDir, { recursive: true })
    await writeFile(path.join(industryStageDir, 'countries.json'), `${JSON.stringify(artifactsByIndustry[industryId], null, 2)}\n`)
  }
  await writeFile(path.join(STAGE, 'build-info.json'), `${JSON.stringify(buildInfo, null, 2)}\n`)

  await commitStage(STAGE, OUT, builtIndustryIds)
  await rm(STAGE, { recursive: true, force: true })

  for (const w of warnings) console.warn(`Warning: ${w}`)
  if (skippedIndustries.length > 0) {
    console.log(`  (skipped, no share tables yet: ${skippedIndustries.join(', ')})`)
  }
  console.log(
    `build-atlas OK: ${builtIndustryIds.length} industr${builtIndustryIds.length === 1 ? 'y' : 'ies'} built (${buildInfo.counts.segmentsBuilt} segments), ${skippedIndustries.length} skipped.`
  )
}

main().catch((err) => {
  console.error('✗ build-atlas crashed:', err.stack ?? err.message)
  process.exit(1)
})

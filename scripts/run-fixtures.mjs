#!/usr/bin/env node
/**
 * Runs scripts/build-atlas.mjs against every fixture in scripts/fixtures/ (except _good,
 * which is the shared baseline overlay-copied into each case) and asserts exit code,
 * stdout/stderr contents, golden output, and (for G13) that a failing run left prior
 * output untouched.
 */
import { mkdtempSync, cpSync, existsSync, readFileSync, rmSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(ROOT, 'scripts', 'fixtures')
const GOOD_BASE = path.join(FIXTURES, '_good')
const BUILD_SCRIPT = path.join(ROOT, 'scripts', 'build-atlas.mjs')

function deepEqual(a, b) {
  if (a === b) return true
  if (typeof a !== typeof b) return false
  if (a === null || b === null) return a === b
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false
    if (a.length !== b.length) return false
    return a.every((v, i) => deepEqual(v, b[i]))
  }
  if (typeof a === 'object') {
    const aKeys = Object.keys(a)
    const bKeys = Object.keys(b)
    if (aKeys.length !== bKeys.length) return false
    return aKeys.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]))
  }
  return false
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function runFixture(name) {
  const fixtureDir = path.join(FIXTURES, name)
  const expectPath = path.join(fixtureDir, 'expect.json')
  if (!existsSync(expectPath)) {
    return { name, ok: false, failures: ['missing expect.json'] }
  }
  const expect = readJson(expectPath)

  const tmp = mkdtempSync(path.join(tmpdir(), 'atlas-fx-'))
  const tmpDataSrc = path.join(tmp, 'data-src')
  const tmpOut = path.join(tmp, 'out')
  const tmpGeo = path.join(tmp, 'geo.json')
  const tmpStage = path.join(tmp, 'stage')

  const noOverlay = existsSync(path.join(fixtureDir, 'NO_OVERLAY'))
  if (!noOverlay) {
    cpSync(path.join(GOOD_BASE, 'data-src'), tmpDataSrc, { recursive: true })
    cpSync(path.join(GOOD_BASE, 'geo.json'), tmpGeo)
  }
  if (existsSync(path.join(fixtureDir, 'data-src'))) {
    mkdirSync(tmpDataSrc, { recursive: true })
    cpSync(path.join(fixtureDir, 'data-src'), tmpDataSrc, { recursive: true })
  }
  if (existsSync(path.join(fixtureDir, 'geo.json'))) {
    cpSync(path.join(fixtureDir, 'geo.json'), tmpGeo)
  }
  if (existsSync(path.join(fixtureDir, 'prev-out'))) {
    mkdirSync(tmpOut, { recursive: true })
    cpSync(path.join(fixtureDir, 'prev-out'), tmpOut, { recursive: true })
  }

  const failures = []
  for (const [i, run] of (expect.runs ?? []).entries()) {
    const args = [
      BUILD_SCRIPT,
      '--src', tmpDataSrc,
      '--out', tmpOut,
      '--geo', tmpGeo,
      '--stage', tmpStage,
      '--now', '2026-07-01',
      ...(run.args ?? []),
    ]
    const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' })
    const label = `run[${i}]${run.args?.length ? ` (${run.args.join(' ')})` : ''}`

    if (result.status !== run.exitCode) {
      failures.push(
        `${label}: exitCode ${result.status} !== expected ${run.exitCode}\n  STDOUT: ${result.stdout}\n  STDERR: ${result.stderr}`
      )
      continue
    }
    for (const needle of run.stderrIncludes ?? []) {
      if (!result.stderr.includes(needle)) {
        failures.push(`${label}: stderr missing "${needle}"\n  STDERR: ${result.stderr}`)
      }
    }
    for (const needle of run.stdoutIncludes ?? []) {
      if (!result.stdout.includes(needle)) {
        failures.push(`${label}: stdout missing "${needle}"\n  STDOUT: ${result.stdout}`)
      }
    }
    for (const [relPath, expectedRelPath] of Object.entries(run.golden ?? {})) {
      const actualPath = path.join(tmpOut, relPath)
      const expectedPath = path.join(fixtureDir, expectedRelPath)
      if (!existsSync(actualPath)) {
        failures.push(`${label}: golden target missing ${relPath}`)
        continue
      }
      const actual = readJson(actualPath)
      const expected = readJson(expectedPath)
      if (!deepEqual(actual, expected)) {
        failures.push(
          `${label}: golden mismatch for ${relPath}\n  ACTUAL:   ${JSON.stringify(actual)}\n  EXPECTED: ${JSON.stringify(expected)}`
        )
      }
    }
    for (const dirName of run.noIndustryDirs ?? []) {
      if (existsSync(path.join(tmpOut, dirName))) {
        failures.push(`${label}: expected no ${dirName}/ directory in out, but it exists`)
      }
    }
  }

  for (const [relPath, sourceRelPath] of Object.entries(expect.unchangedFiles ?? {})) {
    const actualPath = path.join(tmpOut, relPath)
    const sourcePath = path.join(fixtureDir, sourceRelPath)
    if (!existsSync(actualPath) || !existsSync(sourcePath)) {
      failures.push(`unchangedFiles: missing ${relPath} or ${sourceRelPath}`)
      continue
    }
    if (!deepEqual(readJson(actualPath), readJson(sourcePath))) {
      failures.push(`unchangedFiles: ${relPath} was modified by a failing run (should be untouched)`)
    }
  }

  rmSync(tmp, { recursive: true, force: true })
  return { name, ok: failures.length === 0, failures }
}

function main() {
  const names = readdirSync(FIXTURES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
    .sort()

  let pass = 0
  let fail = 0
  for (const name of names) {
    const result = runFixture(name)
    if (result.ok) {
      pass++
      console.log(`PASS ${name}`)
    } else {
      fail++
      console.log(`FAIL ${name}`)
      for (const f of result.failures) console.log(`  ${f}`)
    }
  }
  console.log(`fixtures: ${pass} passed, ${fail} failed`)
  process.exit(fail ? 1 : 0)
}

main()

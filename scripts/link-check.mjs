import { readFileSync } from 'node:fs'

const strict = process.argv.includes('--strict')
const atlas = JSON.parse(readFileSync(new URL('../src/data/atlas.json', import.meta.url), 'utf8'))
const timeoutMs = 15_000

const sources = [
  ...atlas.countries.map((country) => ({ owner: `country:${country.iso3}`, source: country.source })),
  ...atlas.companies.map((company) => ({ owner: `company:${company.id}`, source: company.source })),
]

const byUrl = new Map()
for (const item of sources) {
  if (!item.source?.url) continue
  const existing = byUrl.get(item.source.url)
  if (existing) {
    existing.owners.push(item.owner)
  } else {
    byUrl.set(item.source.url, { ...item.source, owners: [item.owner] })
  }
}

async function check(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let response = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'global-data-atlas-link-check/0.1' },
    })
    if (response.status === 405 || response.status === 403) {
      response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'user-agent': 'global-data-atlas-link-check/0.1' },
      })
    }
    return { ok: response.status >= 200 && response.status < 400, status: response.status, finalUrl: response.url }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const cause = error?.cause?.code ?? error?.cause?.message
    return { ok: false, status: 'ERR', error: cause ? `${message}: ${cause}` : message }
  } finally {
    clearTimeout(timer)
  }
}

const results = []
for (const [url, source] of byUrl.entries()) {
  const result = await check(url)
  results.push({ url, source, result })
}

let failures = 0
for (const { url, source, result } of results) {
  const owners = source.owners.join(', ')
  if (result.ok) {
    console.log(`OK ${result.status} ${url} (${owners})`)
  } else {
    failures += 1
    console.warn(`WARN ${result.status} ${url} (${owners}) ${result.error ?? ''}`)
  }
}

console.log(`Checked ${results.length} unique URLs; ${failures} warning(s).`)
if (strict && failures > 0) process.exit(1)

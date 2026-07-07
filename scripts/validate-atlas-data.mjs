import { readFileSync } from 'node:fs'

const data = JSON.parse(readFileSync(new URL('../src/data/atlas.json', import.meta.url), 'utf8'))
const worldGeo = JSON.parse(readFileSync(new URL('../public/data/world.geo.json', import.meta.url), 'utf8'))
const errors = []
const warnings = []
const industryIds = new Set()
const countryIds = new Set()
const confidenceValues = new Set(['high', 'medium', 'low'])
const geoIso3 = new Set((worldGeo.features ?? []).map((feature) => feature?.properties?.iso3).filter(Boolean))
let sawEditorialStrength = false

function fail(message) {
  errors.push(message)
}

function warn(message) {
  warnings.push(message)
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function checkLocalized(value, path) {
  if (!isObject(value)) {
    fail(`${path} must be an object`)
    return
  }
  for (const lang of ['zh', 'en']) {
    if (typeof value[lang] !== 'string' || value[lang].trim() === '') {
      fail(`${path}.${lang} is required`)
    }
  }
}

function checkSource(source, path) {
  if (!isObject(source)) {
    fail(`${path} must be an object`)
    return
  }
  if (typeof source.label !== 'string' || source.label.trim() === '') fail(`${path}.label is required`)
  if (!Number.isInteger(source.year) || source.year < 2000 || source.year > 2030) {
    fail(`${path}.year must be a reasonable year`)
  }
  if (!confidenceValues.has(source.confidence)) {
    fail(`${path}.confidence must be high, medium, or low`)
  }
  if (typeof source.accessed !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(source.accessed)) {
    fail(`${path}.accessed must be YYYY-MM-DD`)
  }
  try {
    const url = new URL(source.url)
    if (!['http:', 'https:'].includes(url.protocol)) fail(`${path}.url must use http or https`)
  } catch {
    fail(`${path}.url must be a valid URL`)
  }
}

if (typeof data.generated !== 'string' || data.generated.trim() === '') fail('generated is required')
if (!Array.isArray(data.industries) || data.industries.length < 3) fail('at least 3 industries are required')
if (!Array.isArray(data.countries) || data.countries.length < 8) fail('at least 8 countries are required')
if (!Array.isArray(data.companies) || data.companies.length < 20) fail('at least 20 companies are required')

for (const [index, industry] of (data.industries ?? []).entries()) {
  const path = `industries[${index}]`
  if (!/^[a-z0-9-]+$/.test(industry.id ?? '')) fail(`${path}.id must be kebab-case`)
  if (industryIds.has(industry.id)) fail(`${path}.id is duplicated`)
  industryIds.add(industry.id)
  checkLocalized(industry.name, `${path}.name`)
  checkLocalized(industry.summary, `${path}.summary`)
  if (typeof industry.shortName !== 'string' || industry.shortName.trim() === '') fail(`${path}.shortName is required`)
  if (!Array.isArray(industry.keyQuestions) || industry.keyQuestions.length === 0) {
    fail(`${path}.keyQuestions must not be empty`)
  } else {
    industry.keyQuestions.forEach((question, questionIndex) =>
      checkLocalized(question, `${path}.keyQuestions[${questionIndex}]`)
    )
  }
}

for (const [index, country] of (data.countries ?? []).entries()) {
  const path = `countries[${index}]`
  if (!/^[A-Z]{3}$/.test(country.iso3 ?? '')) fail(`${path}.iso3 must be ISO-3`)
  if (!/^[A-Z]{2}$/.test(country.iso2 ?? '')) fail(`${path}.iso2 must be ISO-2`)
  if (country.iso3) {
    const inGeo = geoIso3.has(country.iso3)
    const mapRendered = country.mapRendered
    if (mapRendered !== undefined && mapRendered !== false) {
      fail(`${path}.mapRendered may only be false (omit it for renderable countries)`)
    } else if (!inGeo && mapRendered !== false) {
      fail(`${path}.iso3 is not present in world.geo.json (add "mapRendered": false if intentional)`)
    } else if (inGeo && mapRendered === false) {
      fail(`${path}.mapRendered is false but ${country.iso3} exists in world.geo.json — remove the flag`)
    } else if (!inGeo && mapRendered === false) {
      warn(`${country.iso3} will not render on the map (mapRendered: false); shown in lists only`)
    }
  }
  if (countryIds.has(country.iso3)) fail(`${path}.iso3 is duplicated`)
  countryIds.add(country.iso3)
  checkLocalized(country.name, `${path}.name`)
  checkLocalized(country.headline, `${path}.headline`)
  checkSource(country.source, `${path}.source`)

  if (!isObject(country.strength)) {
    fail(`${path}.strength is required`)
  } else {
    for (const industryId of industryIds) {
      const value = country.strength[industryId]
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        fail(`${path}.strength.${industryId} must be 0-100`)
      }
    }
    sawEditorialStrength = true
  }

  if (!Array.isArray(country.roles)) {
    fail(`${path}.roles must be an array`)
  } else {
    for (const [roleIndex, role] of country.roles.entries()) {
      if (!industryIds.has(role.industryId)) fail(`${path}.roles[${roleIndex}].industryId is unknown`)
      checkLocalized(role.label, `${path}.roles[${roleIndex}].label`)
    }
  }
}

for (const [index, company] of (data.companies ?? []).entries()) {
  const path = `companies[${index}]`
  if (!/^[a-z0-9-]+$/.test(company.id ?? '')) fail(`${path}.id must be kebab-case`)
  if (typeof company.name !== 'string' || company.name.trim() === '') fail(`${path}.name is required`)
  if (!countryIds.has(company.countryIso3)) fail(`${path}.countryIso3 is unknown`)
  checkLocalized(company.role, `${path}.role`)
  checkSource(company.source, `${path}.source`)

  if (!Array.isArray(company.industries) || company.industries.length === 0) {
    fail(`${path}.industries must not be empty`)
  } else {
    for (const industryId of company.industries) {
      if (!industryIds.has(industryId)) fail(`${path}.industries contains unknown id: ${industryId}`)
    }
  }

  if (!Array.isArray(company.segments) || company.segments.some((segment) => typeof segment !== 'string')) {
    fail(`${path}.segments must be a string array`)
  }
}

if (errors.length > 0) {
  console.error('Atlas data validation failed:')
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

if (sawEditorialStrength) warn('Country strength values are editorial MVP scores, not source-backed market share')
for (const warning of warnings) console.warn(`Warning: ${warning}`)
console.log(
  `Atlas data OK: ${data.industries.length} industries, ${data.countries.length} countries, ${data.companies.length} companies.`
)

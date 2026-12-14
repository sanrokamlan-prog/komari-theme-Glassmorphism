import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { themePresets } from '../src/constants/themePresets'

interface AdminCatalog {
  themeName: string
  themeDescription: string
  title: string
  presetLabels: { link: string }
  sections: Record<string, string>
  fields: Record<string, { name: string, help: string }>
}

type LocalizedText = Record<string, string>

interface ManagedItem {
  type: string
  key?: string
  name: LocalizedText
  help?: LocalizedText
  options?: string
  default?: unknown
}

interface ThemeManifest {
  name: LocalizedText
  description: LocalizedText
  configuration: { name: LocalizedText, data: ManagedItem[] }
}

const hanPattern = /\p{Script=Han}/u

// Komari titles have no setting key. Anchor each one to its first setting so
// moving a whole section or reordering a translation file preserves its title.
const sectionByFirstField: Record<string, string> = {
  statusPageLanguage: 'appearance',
  alertEnabled: 'dashboard',
  generalCardPreset: 'overviewCards',
  homeToolsEnabled: 'privacy',
  groupNodeCountEnabled: 'nodes',
  nodeDetailSectionTabsEnabled: 'detailCards',
  gpuChartEnabled: 'charts',
  backgroundEnabled: 'background',
}

function readCatalogs(directory: string) {
  const codes = readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort()
  const manifestKeys = new Set<string>()
  // Keep the two built-in options first, followed by additional locale folders.
  return Array.from(new Set(['zh-CN', 'en-US', ...codes]), (code) => {
    const meta = JSON.parse(readFileSync(resolve(directory, code, 'meta.json'), 'utf8'))
    const key = meta.manifestKey
    if (meta.code !== code || code.includes(',') || typeof key !== 'string' || !key.trim() || manifestKeys.has(key))
      throw new Error(`Invalid locale code or duplicate/missing manifestKey in ${code}/meta.json`)
    manifestKeys.add(key)
    const catalog: AdminCatalog = JSON.parse(readFileSync(resolve(directory, code, 'admin.json'), 'utf8'))
    return { code, key, catalog }
  })
}

// Preserve the manifest's one-row-per-setting layout and blank lines between sections.
function formatManifest(manifest: ThemeManifest): string {
  const { data } = manifest.configuration
  const rows = data.map((item, index) => {
    const properties = Object.entries(item).map(([key, value]) => {
      const encoded = key === 'name' || key === 'help'
        ? `{ ${Object.entries(value).map(([lang, text]) => `${JSON.stringify(lang)}: ${JSON.stringify(text)}`).join(', ')} }`
        : JSON.stringify(value)
      return `${JSON.stringify(key)}: ${encoded}`
    })
    const gap = index > 0 && item.type === 'title' ? '\n' : ''
    return `${gap}      { ${properties.join(', ')} }`
  })
  const json = JSON.stringify(manifest, (_, value) => value === data ? [] : value, 2)
  return `${json.replace('    "data": []', () => `    "data": [\n${rows.join(',\n')}\n    ]`)}\n`
}

export function syncAdminManifest(path: string, check: boolean): void {
  const source = readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
  const manifest: ThemeManifest = JSON.parse(source)
  const { configuration } = manifest
  const catalogs = readCatalogs(resolve(dirname(path), 'src/i18n/locales'))

  function translate(id: string, get: (catalog: AdminCatalog) => string): LocalizedText {
    return Object.fromEntries(catalogs.map(({ code, key, catalog }) => {
      const text = get(catalog)
      if (typeof text !== 'string' || !text.trim())
        throw new Error(`Missing ${id} in ${code}/admin.json`)
      return [key, text]
    }))
  }

  manifest.name = translate('themeName', catalog => catalog.themeName)
  manifest.description = translate('themeDescription', catalog => catalog.themeDescription)
  for (const [key, preset] of Object.entries(themePresets)) {
    const field = configuration.data.find(item => item.key === key)
    if (field?.type !== 'select')
      throw new Error(`Missing preset dropdown: ${key}`)
    field.options = preset.choices.map(([, option]) => option).join(',')
    field.default = preset.choices.find(([id]) => id === preset.fallback)?.[1]
  }

  const language = configuration.data.find(item => item.key === 'statusPageLanguage')
  if (language?.type !== 'select' || !catalogs.some(({ code }) => language.default === code))
    throw new Error('Expected a statusPageLanguage select with a supported default in komari-theme.json')
  language.options = catalogs.map(({ code }) => code).join(',')
  configuration.name = translate('title', catalog => catalog.title)

  // Modern Komari renders keyless textboxes as HTML. Older forms ignore them.
  const link = configuration.data.find(item => item.type === 'textbox')
  if (!link)
    throw new Error('Missing preset label update link')
  const labels = translate('presetLabels.link', catalog => catalog.presetLabels.link)
  link.name = Object.fromEntries(catalogs.map(({ code, key }) => {
    const label = labels[key]!.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    return [key, `<a href="/?presetLabels=${encodeURIComponent(code)}"><u>${label}</u></a>`]
  }))

  const sections = new Set<string>()
  const fields = new Set<string>()
  for (const [index, item] of configuration.data.entries()) {
    if (item === link)
      continue
    if (item.type === 'title') {
      const section = sectionByFirstField[configuration.data[index + 1]?.key ?? '']
      if (!section || sections.has(section))
        throw new Error(`Unknown or duplicate section at configuration.data[${index}]`)
      sections.add(section)
      item.name = translate(`sections.${section}`, catalog => catalog.sections[section])
      continue
    }

    const { key } = item
    if (!key || fields.has(key))
      throw new Error(`Missing or duplicate key at configuration.data[${index}]`)
    fields.add(key)
    if (item.type === 'select') {
      const options = item.options?.split(',') ?? []
      if (typeof item.default !== 'string' || !options.includes(item.default) || new Set(options).size !== options.length
        || options.some(option => !option || option.trim() !== option || hanPattern.test(option))) {
        throw new Error(`Invalid, duplicate or untranslated options or default for ${key}`)
      }
    }
    item.name = translate(`fields.${key}.name`, catalog => catalog.fields[key]?.name)
    item.help = translate(`fields.${key}.help`, catalog => catalog.fields[key]?.help)
  }
  for (const { code, catalog } of catalogs) {
    for (const key of Object.keys(catalog.fields)) {
      if (!fields.has(key))
        throw new Error(`Unused fields.${key} in ${code}/admin.json`)
    }
    for (const key of Object.keys(catalog.sections)) {
      if (!sections.has(key))
        throw new Error(`Unused sections.${key} in ${code}/admin.json`)
    }
  }

  const output = formatManifest(manifest)
  if (output === source)
    return
  if (check)
    throw new Error('komari-theme.json is stale. Run bun scripts/i18n-manifest.ts to update it.')
  writeFileSync(path, output)
}

if (import.meta.main)
  syncAdminManifest(resolve(process.cwd(), 'komari-theme.json'), process.argv.includes('--check'))

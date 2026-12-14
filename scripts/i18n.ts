import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import ts from 'typescript'
import { createI18n } from 'vue-i18n'

const root = resolve('src/i18n/locales')
const registry = resolve(root, '../registry.ts')
const source = 'en-US'
const [command, newCode] = process.argv.slice(2)
const localePattern = /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2}|-\d{3})?$/
const placeholder = /\{(\w+)\}/g
const keyPattern = /^\w+$/
const domainPattern = /^[a-z][a-zA-Z0-9]*$/
const hanPattern = /\p{Script=Han}/u

function readJson(file: string) {
  const text = readFileSync(file, 'utf8')
  const data = JSON.parse(text)
  // JSON.parse keeps only the last occurrence. Inspect the source before comparing catalogs.
  function visit(node: ts.Node) {
    if (ts.isObjectLiteralExpression(node)) {
      const keys = new Set<string>()
      for (const property of node.properties) {
        if (property.name && ts.isStringLiteral(property.name)) {
          const key = property.name.text
          if (keys.has(key))
            throw new Error(`${file}: duplicate key ${key}`)
          keys.add(key)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.parseJsonText(file, text))
  return data
}

function addLocale(code: string) {
  if (!localePattern.test(code) || Intl.getCanonicalLocales(code)[0] !== code)
    throw new Error('Use a canonical language code, for example bun run i18n:add id-ID')
  const target = resolve(root, code)
  const names = new Intl.DisplayNames(code, { type: 'language' })
  const meta = readJson(resolve(root, source, 'meta.json'))
  mkdirSync(target)
  cpSync(resolve(root, source), target, { recursive: true })
  const settings = { ...meta, code, nativeName: names.of(code), manifestKey: code }
  writeFileSync(resolve(target, 'meta.json'), `${JSON.stringify(settings, null, 2)}\n`)
  console.log(`Translate ${target}, review meta.json, then run bun run i18n:sync.`)
}

function entries(value: unknown, path: string, result: Map<string, string>) {
  if (typeof value === 'string' && value.trim()) {
    result.set(path, value)
    return
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.keys(value).length)
    throw new Error(`${path}: expected a non-empty translation`)
  for (const [key, child] of Object.entries(value)) {
    if (!keyPattern.test(key))
      throw new Error(`${path}: invalid key ${key}`)
    entries(child, `${path}.${key}`, result)
  }
}

function parameters(message: string) {
  return [...new Set(message.match(placeholder))].sort().join(',')
}

function catalogs(code: string) {
  const dir = resolve(root, code)
  const meta = readJson(resolve(dir, 'meta.json'))
  if (!localePattern.test(code) || Intl.getCanonicalLocales(code)[0] !== code || meta.code !== code
    || typeof meta.nativeName !== 'string' || !meta.nativeName.trim() || !['ltr', 'rtl'].includes(meta.direction)
    || typeof meta.wrapLabels !== 'boolean' || typeof meta.wordSeparator !== 'string'
    || typeof meta.coreUnit !== 'string' || typeof meta.regionUnit !== 'string') {
    throw new Error(`${code}/meta.json: invalid language metadata`)
  }
  const messages: Record<string, Record<string, string>> = {}
  const strings = new Map<string, string>()
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.json') || file === 'meta.json')
      continue
    const domain = file.slice(0, -5)
    const data = readJson(resolve(dir, file))
    entries(data, domain, strings)
    if (domain !== 'admin') {
      if (!domainPattern.test(domain) || Object.values(data).some(value => typeof value !== 'string'))
        throw new Error(`${code}/${file}: expected a flat message catalog`)
      messages[domain] = data
    }
  }
  const composer = createI18n({ legacy: false, locale: code, messages: { [code]: messages } }).global
  for (const [key, value] of strings) {
    // The topology example documents a literal tag prefix accepted in user data.
    const prose = key === 'tools.upstreamTagZh' && value.startsWith('上游:') ? value.slice(3) : value
    if ((code === 'en' || code.startsWith('en-')) && hanPattern.test(prose))
      throw new Error(`${code}/${key}: unexpected Chinese text in English translation`)
    if (key.startsWith('admin.'))
      continue
    const values = Object.fromEntries(Array.from(value.matchAll(placeholder), match => [match[1], 'sample']))
    composer.t(key, values)
  }
  return { strings, domains: Object.keys(messages) }
}

function sync(check: boolean) {
  const codes = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
  const base = catalogs(source)
  const imports: string[] = []
  const messages: string[] = []
  const metadata: string[] = []
  for (const code of codes) {
    const { strings } = code === source ? base : catalogs(code)
    for (const key of new Set([...base.strings.keys(), ...strings.keys()])) {
      const expected = base.strings.get(key)
      const actual = strings.get(key)
      if (!actual || !expected || parameters(expected) !== parameters(actual))
        throw new Error(`${code}/${key}: missing, extra or mismatched parameters`)
    }
    const prefix = code.replaceAll('-', '')
    const fields = []
    for (const domain of [...base.domains, 'meta']) {
      const name = `${prefix}_${domain}`
      imports.push(`import ${name} from './locales/${code}/${domain}.json' with { type: 'json' }`)
      if (domain !== 'meta')
        fields.push(`    ${domain}: ${name},`)
    }
    metadata.push(`  '${code}': ${prefix}_meta,`)
    messages.push(`  '${code}': {\n${fields.join('\n')}\n  },`)
  }
  const output = [
    '// Generated by bun run i18n:sync. Edit the JSON catalogs instead.',
    ...imports.sort(),
    '',
    'export const messages = {',
    ...messages,
    '}',
    '',
    'export const metadata = {',
    ...metadata,
    '}',
    '',
  ].join('\n')
  if (check) {
    if (readFileSync(registry, 'utf8').replaceAll('\r\n', '\n') !== output)
      throw new Error('Locale registry is stale. Run bun run i18n:sync.')
    console.log(`Checked ${base.strings.size} messages in ${codes.length} locales.`)
  }
  else {
    writeFileSync(registry, output)
  }
}

if (command === 'add')
  addLocale(newCode ?? '')
else if (command === 'sync' || command === 'check')
  sync(command === 'check')
else
  throw new Error('Expected add, sync or check')

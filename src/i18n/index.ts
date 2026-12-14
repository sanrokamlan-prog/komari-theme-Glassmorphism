import { useStorage } from '@vueuse/core'
import charts from './charts'
import common from './common'
import detail from './detail'
import home from './home'
import nodes from './nodes'
import ping from './ping'
import tools from './tools'

type Locale = 'zh-CN' | 'en-US'

export const locale = useStorage<Locale>('theme:language', 'zh-CN', undefined, {
  writeDefaults: false,
  serializer: {
    read: value => value === 'en-US' ? 'en-US' : 'zh-CN',
    write: value => value,
  },
})

const english = { ...common, ...home, ...nodes, ...detail, ...charts, ...ping, ...tools }
export type MessageKey = keyof typeof english

const placeholder = /\{(\w+)\}/g

// Chinese source messages are also the keys. Substitute values once, so user text stays literal.
export function t(key: MessageKey, values?: Record<string, unknown>): string {
  const message = locale.value === 'en-US' ? english[key] : key
  if (!values)
    return message
  return message.replace(placeholder, (match, name: string) => String(values[name] ?? match))
}

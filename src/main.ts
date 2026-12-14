import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { i18n, isLocale, setStatusPageLanguage } from '@/i18n'
import { setupIconify } from '@/utils/iconify'
import { message } from '@/utils/message'
import App from './App.vue'
import router from './router'
import PresetLabels from './views/PresetLabels.vue'

import './styles/main.css'

window.$message = message

setupIconify().catch((err) => {
  console.warn('[main] iconify init failed', err)
})

const pinia = createPinia()
// The managed form passes its own locale. Never change the visitor preference.
const presetLocale = new URLSearchParams(location.search).get('presetLabels')
const review = location.pathname === '/' && isLocale(presetLocale)
if (review)
  setStatusPageLanguage(presetLocale)
const app = createApp(review ? PresetLabels : App)

app.use(pinia)
app.use(i18n)
if (!review)
  app.use(router)

app.mount('#app')

import type { PresetLabelChange } from '@/constants/themePresets'
import type AdminCatalog from '@/i18n/locales/en-US/admin.json'
import { onMounted, ref, shallowRef } from 'vue'
import { locale, t } from '@/i18n'
import { reviewPresetLabels, ThemeSettingsError } from '@/services/theme-settings.service'

export function usePresetLabels() {
  const catalog = shallowRef<typeof AdminCatalog>()
  const changes = shallowRef<PresetLabelChange[]>([])
  const busy = ref(true)
  const error = ref('')

  onMounted(async () => {
    try {
      // The managed form selects the catalog at runtime. Keep it out of dashboard downloads.
      const { default: admin } = await import(`../i18n/locales/${locale.value}/admin.json`)
      catalog.value = admin
      document.title = admin.presetLabels.title
      changes.value = await reviewPresetLabels()
    }
    catch (cause) {
      error.value = cause instanceof ThemeSettingsError ? cause.message : catalog.value?.presetLabels.failed ?? t('charts.loadFailed')
    }
    finally { busy.value = false }
  })

  async function save() {
    if (busy.value || !changes.value.length || !catalog.value)
      return
    busy.value = true
    error.value = ''
    try {
      changes.value = await reviewPresetLabels(changes.value)
      if (changes.value.length)
        error.value = catalog.value.presetLabels.changed
    }
    catch (cause) {
      error.value = cause instanceof ThemeSettingsError ? cause.message : t('ping.saveFailed')
    }
    finally { busy.value = false }
  }

  return { catalog, changes, busy, error, save }
}

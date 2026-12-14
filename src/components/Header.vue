<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed, defineAsyncComponent, inject, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useVisitorAudit } from '@/composables/useVisitorAudit'
import { languageMeta, t } from '@/i18n'
import { metadata } from '@/i18n/registry'
import { useAppStore } from '@/stores/app'

const router = useRouter()
const appStore = useAppStore()
const { record: recordVisitorEvent } = useVisitorAudit()

const isScrolled = inject<ReturnType<typeof ref<boolean>>>('isScrolled', ref(false))

const siteFavicon = ref('/favicon.ico')
const pingSettingsOpen = ref(false)
const ThemePingSettings = defineAsyncComponent(() => import('@/components/ThemePingSettings.vue'))
const VisitorInfo = defineAsyncComponent(() => import('@/components/VisitorInfo.vue'))

const languages = Object.values(metadata).map(({ code, nativeName }) => ({ value: code, label: nativeName, lang: code }))
const languageOptions = computed(() => [
  { value: 'auto', label: t('home.siteLanguage', { language: metadata[appStore.managedLanguage].nativeName }) },
  ...languages,
])
const languageTitle = computed(() => t('home.switchLanguage', { language: languageMeta.value.nativeName }))

const actionButtons = computed(() => {
  const themeTitleMap = {
    auto: appStore.managedThemeMode === 'beijing'
      ? appStore.isBeijingDaytime ? t('home.beijingDay') : t('home.beijingNight')
      : appStore.managedThemeMode === 'light' ? t('home.managedLight') : t('home.managedDark'),
    light: t('home.light'),
    dark: t('home.dark'),
  } as const

  const themeIconMap = {
    auto: appStore.isDark ? 'icon-park-outline:moon' : 'icon-park-outline:sun-one',
    light: 'icon-park-outline:sun-one',
    dark: 'icon-park-outline:moon',
  } as const

  const buttons: Array<{ title: string, icon: string, action: string, pressed?: boolean, href?: string }> = []

  if (router.currentRoute.value.name === 'home' && appStore.homeToolsEnabled) {
    buttons.push({
      title: appStore.homeAdvancedToolsVisible ? t('home.hideTools') : t('home.showTools'),
      icon: 'tabler:tools',
      action: 'toggleHomeTools',
      pressed: appStore.homeAdvancedToolsVisible,
    })
  }

  if (router.currentRoute.value.name === 'home' && appStore.privateFeaturesAllowed) {
    buttons.push({
      title: t('common.serverPing'),
      icon: 'tabler:server-cog',
      action: 'openThreeNetPingSettings',
    })
  }

  buttons.push({
    title: t('home.switchTheme', { theme: themeTitleMap[appStore.themeMode] }),
    icon: themeIconMap[appStore.themeMode],
    action: 'toggleTheme',
  })

  if (!appStore.loading && (appStore.privateFeaturesAllowed || !appStore.hideAdminEntryWhenLoggedOut)) {
    buttons.push({
      title: t('home.admin'),
      icon: 'icon-park-outline:setting',
      action: 'jumpToSetting',
      href: '/admin',
    })
  }
  return buttons
})

function handleButtonClick(action: string) {
  switch (action) {
    case 'toggleTheme':
      appStore.updateThemeMode()
      void recordVisitorEvent({
        event: 'theme_mode_change',
        path: router.currentRoute.value.path,
        route: String(router.currentRoute.value.name ?? ''),
        target: appStore.themeMode,
      })
      break
    case 'toggleHomeTools':
      appStore.homeAdvancedToolsVisible = !appStore.homeAdvancedToolsVisible
      break
    case 'openThreeNetPingSettings':
      pingSettingsOpen.value = true
      break
    case 'jumpToSetting':
      void recordVisitorEvent({
        event: 'admin_entry_click',
        path: router.currentRoute.value.path,
        route: String(router.currentRoute.value.name ?? ''),
      })
      break
  }
}

const sitename = computed(() => appStore.publicSettings?.sitename || 'Komari Monitor')
</script>

<template>
  <!-- 访客 IP 组件，全局悬浮 -->
  <VisitorInfo v-if="!appStore.loading && appStore.visitorInfoEnabled" />
  <ThemePingSettings v-if="pingSettingsOpen" :open="pingSettingsOpen" @update:open="pingSettingsOpen = $event" />

  <div
    class="transition-all duration-200 top-0 sticky z-10 border-b border-transparent pt-[env(safe-area-inset-top)]"
    :class="isScrolled ? '!border-slate-500/10 backdrop-blur-lg' : 'bg-transparent'"
  >
    <div class="px-4 flex-between h-14 max-w-[1280px] mx-auto gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
      <div class="flex min-w-0 items-center gap-2 sm:gap-3 cursor-pointer" @click="router.push('/')">
        <Avatar class="size-8 shrink-0">
          <AvatarImage :src="siteFavicon" :alt="sitename" />
          <AvatarFallback>{{ sitename.slice(0, 1) }}</AvatarFallback>
        </Avatar>
        <h3 class="m-0 truncate text-base sm:text-lg font-semibold">
          {{ sitename }}
        </h3>
      </div>
      <TooltipProvider :delay-duration="200">
        <div class="flex shrink-0 items-center gap-1 sm:gap-2">
          <Tooltip v-if="languages.length > 1">
            <Select v-model="appStore.languagePreference" :options="languageOptions" :aria-label="languageTitle">
              <template #trigger>
                <TooltipTrigger as-child>
                  <Button variant="ghost" size="icon-sm">
                    <Icon icon="icon-park-outline:translate" :width="18" :height="18" />
                  </Button>
                </TooltipTrigger>
              </template>
            </Select>
            <TooltipContent>{{ languageTitle }}</TooltipContent>
          </Tooltip>
          <Tooltip v-for="button in actionButtons" :key="button.action">
            <TooltipTrigger as-child>
              <Button
                :as="button.href ? 'a' : 'button'"
                :href="button.href"
                variant="ghost"
                size="icon-sm"
                :aria-label="button.title"
                :aria-pressed="button.pressed"
                :class="button.pressed && 'bg-background/70 text-selection'"
                @click="handleButtonClick(button.action)"
                @auxclick="button.href && $event.button === 1 && handleButtonClick(button.action)"
              >
                <Icon :icon="button.icon" :width="18" :height="18" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ button.title }}</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { usePresetLabels } from '@/composables/usePresetLabels'
import { t } from '@/i18n'

const { catalog, changes, busy, error, save } = usePresetLabels()
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-xl flex-col justify-center p-4 text-foreground">
    <section class="rounded-2xl border bg-card p-5 shadow-sm sm:p-7" :aria-busy="busy">
      <template v-if="catalog">
        <h1 class="text-xl font-semibold">
          {{ catalog.presetLabels.title }}
        </h1>
        <template v-if="changes.length">
          <p class="mt-2 text-sm text-muted-foreground">
            {{ catalog.presetLabels.description }}
          </p>
          <dl class="my-4 divide-y border-y text-sm">
            <div v-for="change in changes" :key="change.key" class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
              <dt>{{ catalog.fields[change.key].name }}</dt>
              <dd class="flex items-center gap-2">
                <span class="text-muted-foreground">{{ change.from }}</span>
                <span aria-hidden="true">→</span>
                <strong class="font-medium" lang="en">{{ change.to }}</strong>
              </dd>
            </div>
          </dl>
        </template>
        <p v-else-if="!error" role="status" class="mt-3 text-sm">
          {{ busy ? t('home.loading') : catalog.presetLabels.current }}
        </p>
      </template>
      <p v-if="error" role="alert" class="mt-3 text-sm text-destructive">
        {{ error }}
      </p>
      <div class="mt-5 flex flex-wrap items-center justify-end gap-2">
        <Button as="a" href="/admin/theme_managed" variant="outline">
          {{ catalog?.presetLabels.back ?? t('home.admin') }}
        </Button>
        <Button v-if="catalog && changes.length" :disabled="busy" @click="save">
          {{ busy ? t('ping.saving') : catalog.presetLabels.apply }}
        </Button>
      </div>
    </section>
  </main>
</template>

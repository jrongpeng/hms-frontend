<template>
  <div class="jimu-report-page">
    <iframe
      v-if="src"
      class="jimu-report-iframe"
      :src="src"
      frameborder="0"
      allow="clipboard-read; clipboard-write; fullscreen"
      title="积木报表"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  mode: { type: String, default: 'report' },
  reportCode: { type: String, default: '' },
  query: { type: Object, default: () => ({}) }
})
const route = useRoute()
const query = computed(() => (props.query && Object.keys(props.query).length ? props.query : route.query))

function appendQuery(url, query) {
  const params = Object.entries(query || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
  if (!params.length) return url
  return `${url}${url.includes('?') ? '&' : '?'}${params.join('&')}`
}

const src = computed(() => {
  if (props.mode === 'drag') return appendQuery('/drag/list', query.value)
  if (props.reportCode) return appendQuery(`/jmreport/view/${props.reportCode}`, query.value)
  return appendQuery('/jmreport/list', query.value)
})
</script>

<style scoped>
.jimu-report-page {
  height: calc(100vh - 110px);
  background: #fff;
  border: 1px solid #e5e9f0;
  border-radius: 8px;
  overflow: hidden;
}
.jimu-report-iframe {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
}
</style>

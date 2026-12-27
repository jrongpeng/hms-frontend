<template>
  <MdPage :module="'combo'" :title="cfg.title" :config="cfg"
    :code-key="cfg.codeKey" :name-key="cfg.nameKey" />
</template>
<script setup>
import MdPage from '@/components/md/MdPage.vue'
import { MODULES } from './config'
const cfg = MODULES.combo
</script>

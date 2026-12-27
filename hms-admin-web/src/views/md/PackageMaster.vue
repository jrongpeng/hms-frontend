<template>
  <MdPage :module="'package'" :title="cfg.title" :config="cfg"
    :code-key="cfg.codeKey" :name-key="cfg.nameKey" />
</template>
<script setup>
import MdPage from '@/components/md/MdPage.vue'
import { MODULES } from './config'
const cfg = MODULES.package
</script>

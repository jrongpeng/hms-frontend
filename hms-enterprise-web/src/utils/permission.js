/** 权限指令：无权限按钮直接隐藏（不置灰）。用法 v-perm="'exam:register:add'" */
import { useUserStore } from '@/store/user'

function hasPerm(value) {
  if (!value) return true
  const store = useUserStore()
  const perms = store.permissions || []
  const list = Array.isArray(value) ? value : [value]
  return list.some((p) => perms.includes(p) || perms.includes('*:*') || perms.includes('sys:admin'))
}

export const permissionDirective = {
  mounted(el, binding) {
    if (!hasPerm(binding.value)) el.remove()
  },
  updated(el, binding) {
    if (!hasPerm(binding.value)) el.remove()
  }
}

export { hasPerm }

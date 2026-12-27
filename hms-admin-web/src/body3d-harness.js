import { createApp, h } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import Body3DViewer from '@/components/body3d/Body3DViewer.vue'

const errors = []
window.addEventListener('error', (e) => { errors.push(String(e.message)); render() })
window.addEventListener('unhandledrejection', (e) => { errors.push('rejection: ' + String(e.reason)); render() })

function render() {
  let d = document.getElementById('diag')
  if (!d) {
    d = document.createElement('div')
    d.id = 'diag'
    d.style.cssText = 'font:12px monospace;color:#111;padding:4px'
    document.body.appendChild(d)
  }
  d.textContent = 'DIAG ' + JSON.stringify({
    errors,
    items: document.querySelectorAll('.b3d-item').length,
    canvas: !!document.querySelector('.b3d-canvas'),
    parts: window.__body3dParts || null,
    fallback: document.querySelector('.b3d-fallback') ? document.querySelector('.b3d-fallback').textContent.trim().slice(0, 120) : null
  })
}

const app = createApp({
  render: () => h('div', { style: 'padding:12px' }, [h(Body3DViewer, { height: '640px' })])
})
app.use(ElementPlus)
app.mount('#app')

setTimeout(() => {
  const c = document.querySelector('.b3d-canvas')
  let gl = null
  try { gl = c && (c.getContext('webgl2') || c.getContext('webgl')) ? 'webgl-ok' : 'no-gl' } catch (e) { gl = 'err' }
  window.__body3dParts = { gl, w: c ? c.width : 0, h: c ? c.height : 0 }
  render()
}, 2500)
import { useEffect, useState } from 'react'
export function useShell() {
  const [state, setState] = useState<'pending' | 'ready' | 'unavailable'>('pending')
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      queueMicrotask(() => setState('unavailable'))
      return
    }
    const sw = navigator.serviceWorker
    let controlled = !!sw.controller
    sw.addEventListener('controllerchange', () => {
      if (controlled) location.reload()
      controlled = true
    })
    const base = import.meta.env.BASE_URL
    sw.register(base + 'sw.js', { scope: base })
      .then((reg) => {
        function check() {
          if (reg.waiting && sw.controller) setWaiting(reg.waiting)
          const installing = reg.installing
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && sw.controller) setWaiting(installing)
            if (installing.state === 'redundant' && !sw.controller) setState('unavailable')
          })
        }
        check()
        reg.addEventListener('updatefound', check)
        void sw.ready.then(() => setState('ready'))
      })
      .catch(() => setState('unavailable'))
  }, [])
  return { state, waiting }
}

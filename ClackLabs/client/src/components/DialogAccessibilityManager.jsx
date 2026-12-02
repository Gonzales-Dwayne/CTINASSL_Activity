import { useEffect } from 'react'

const selector = '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]'
const getFocusable = (root) => [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((node) => node.getClientRects().length)

export default function DialogAccessibilityManager() {
  useEffect(() => {
    let active = null
    let returnFocus = null
    const onKeyDown = (event) => {
      if (!active || event.key !== 'Tab') return
      const list = getFocusable(active)
      if (!list.length) { event.preventDefault(); active.focus(); return }
      const first = list[0]
      const last = list[list.length - 1]
      if (event.shiftKey && (document.activeElement === first || !active.contains(document.activeElement))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (document.activeElement === last || !active.contains(document.activeElement))) { event.preventDefault(); first.focus() }
    }
    const sync = () => {
      const next = [...document.querySelectorAll(selector)].find((element) => element.getClientRects().length > 0 && !element.closest('[data-open="false"]')) || null
      if (next === active) return
      if (active && !next) returnFocus?.focus?.()
      if (next && !active) {
        returnFocus = document.activeElement
        const first = getFocusable(next)[0]
        window.requestAnimationFrame(() => (first || next).focus?.())
      }
      active = next
    }
    const observer = new MutationObserver(sync)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'data-open', 'aria-modal'] })
    document.addEventListener('keydown', onKeyDown)
    sync()
    return () => { observer.disconnect(); document.removeEventListener('keydown', onKeyDown); if (active) returnFocus?.focus?.() }
  }, [])
  return null
}

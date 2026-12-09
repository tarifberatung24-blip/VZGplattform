/**
 * Keeps Tab inside a modal (audit L11). The dialog primitive's own focus guards
 * were observed to hand focus to the page behind the dialog (guard, then <body>,
 * then the site header), so Tab wraps explicitly at the first/last control.
 */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function focusableWithin(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.hasAttribute("data-base-ui-focus-guard") && el.getAttribute("aria-hidden") !== "true" && el.tabIndex >= 0,
  )
}

/** The element Tab must move to, or `null` when the browser's own order is fine. */
export function trapTarget<T>(items: readonly T[], active: T | null, shift: boolean): T | null {
  if (items.length === 0) return null
  const index = active === null ? -1 : items.indexOf(active)
  if (index === -1) return shift ? items[items.length - 1] : items[0]
  if (!shift && index === items.length - 1) return items[0]
  if (shift && index === 0) return items[items.length - 1]
  return null
}

export function handleTrapKeyDown(event: { key: string; shiftKey: boolean; preventDefault(): void; currentTarget: HTMLElement }) {
  if (event.key !== "Tab") return
  const root = event.currentTarget
  const items = focusableWithin(root)
  const active = root.ownerDocument.activeElement as HTMLElement | null
  const target = trapTarget(items, active && root.contains(active) ? active : null, event.shiftKey)
  if (target) {
    event.preventDefault()
    target.focus()
  }
}

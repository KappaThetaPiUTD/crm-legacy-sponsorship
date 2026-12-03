// Color themes for the app. The colors themselves live in index.css;
// this file only picks one and remembers it in this browser.

export const themes = [
  { id: 'evergreen', name: 'Evergreen', swatch: '#16a34a', sidebar: '#0b1510' },
  { id: 'ocean', name: 'Ocean', swatch: '#2563eb', sidebar: '#0b1220' },
  { id: 'royal', name: 'Royal', swatch: '#7c3aed', sidebar: '#120d1f' },
  { id: 'sunset', name: 'Sunset', swatch: '#ea580c', sidebar: '#1a0f08' },
  { id: 'rose', name: 'Rose', swatch: '#e11d48', sidebar: '#1a0b10' },
] as const

export type ThemeId = (typeof themes)[number]['id']

const storageKey = 'evergreen-theme'
const isThemeId = (value: unknown): value is ThemeId => themes.some((t) => t.id === value)

export function getTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(storageKey)
    return isThemeId(saved) ? saved : 'evergreen'
  } catch {
    return 'evergreen'
  }
}

export function applyTheme(id: ThemeId) {
  if (id === 'evergreen') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', id)
}

export function setTheme(id: ThemeId) {
  applyTheme(id)
  try {
    localStorage.setItem(storageKey, id)
  } catch {
    // Private browsing can block storage; the theme still applies until reload.
  }
}

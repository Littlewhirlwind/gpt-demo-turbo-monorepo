// theme.ts
export function setTheme(theme: 'light' | 'dark' | 'red') {
  document.documentElement.dataset.theme = theme
  localStorage.setItem('theme', theme)
}

export function initTheme() {
  const saved = localStorage.getItem('theme') as 'light' | 'dark' | 'red' | null
  setTheme(saved || 'light')
}

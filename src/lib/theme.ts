/** Light, dark, or as the computer is set. */
export type Theme = 'light' | 'dark' | 'auto';
const KEPT = 'keystone.theme';
const dark = matchMedia('(prefers-color-scheme: dark)');

export const theme = () => (localStorage.getItem(KEPT) as Theme | null) ?? 'auto';
export function applyTheme(to?: Theme) {
  if (to) localStorage.setItem(KEPT, to);
  document.documentElement.classList.toggle('dark', theme() === 'dark' || (theme() === 'auto' && dark.matches));
}
dark.addEventListener('change', () => applyTheme());

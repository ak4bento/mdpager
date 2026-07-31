import type { Style } from './types.js'

/**
 * Satu tema menetapkan style untuk setiap peran visual dalam dokumen.
 * Renderer hanya menyebut peran, tidak pernah warna mentah.
 */
export interface Theme {
  name: string
  dark: boolean
  /** Nama tema shiki yang dipakai untuk syntax highlight code block. */
  shikiTheme: string
  text: Style
  dim: Style
  heading: [Style, Style, Style, Style, Style, Style]
  headingRule: Style
  link: Style
  code: Style
  codeBorder: Style
  quote: Style
  quoteBar: Style
  bullet: Style
  tableBorder: Style
  tableHeader: Style
  rule: Style
  match: Style
  matchCurrent: Style
  statusBar: Style
  statusKey: Style
  statusError: Style
  tocSelected: Style
  linkFocused: Style
}

const dark: Theme = {
  name: 'dark',
  dark: true,
  shikiTheme: 'github-dark',
  text: { fg: '#c0caf5' },
  dim: { fg: '#565f89' },
  heading: [
    { fg: '#7aa2f7', bold: true },
    { fg: '#89ddff', bold: true },
    { fg: '#9ece6a', bold: true },
    { fg: '#e0af68', bold: true },
    { fg: '#bb9af7', bold: true },
    { fg: '#f7768e', bold: true },
  ],
  headingRule: { fg: '#3b4261' },
  link: { fg: '#7dcfff', underline: true },
  code: { fg: '#9ece6a' },
  codeBorder: { fg: '#3b4261' },
  quote: { fg: '#9aa5ce', italic: true },
  quoteBar: { fg: '#565f89' },
  bullet: { fg: '#7aa2f7' },
  tableBorder: { fg: '#3b4261' },
  tableHeader: { fg: '#c0caf5', bold: true },
  rule: { fg: '#3b4261' },
  match: { bg: '#3d59a1', fg: '#c0caf5' },
  matchCurrent: { bg: '#e0af68', fg: '#1a1b26', bold: true },
  statusBar: { bg: '#1f2335', fg: '#a9b1d6' },
  statusKey: { fg: '#7aa2f7', bold: true },
  statusError: { fg: '#f7768e', bold: true },
  tocSelected: { bg: '#3d59a1', fg: '#c0caf5', bold: true },
  linkFocused: { fg: '#7dcfff', underline: true, bold: true },
}

const light: Theme = {
  name: 'light',
  dark: false,
  shikiTheme: 'github-light',
  text: { fg: '#1f2328' },
  dim: { fg: '#6e7781' },
  heading: [
    { fg: '#1a4b8c', bold: true },
    { fg: '#0b6e79', bold: true },
    { fg: '#2d6a1f', bold: true },
    { fg: '#8a5a00', bold: true },
    { fg: '#6b3fa0', bold: true },
    { fg: '#a11d33', bold: true },
  ],
  headingRule: { fg: '#d0d7de' },
  link: { fg: '#0969da', underline: true },
  code: { fg: '#2d6a1f' },
  codeBorder: { fg: '#d0d7de' },
  quote: { fg: '#57606a', italic: true },
  quoteBar: { fg: '#afb8c1' },
  bullet: { fg: '#1a4b8c' },
  tableBorder: { fg: '#d0d7de' },
  tableHeader: { fg: '#1f2328', bold: true },
  rule: { fg: '#d0d7de' },
  match: { bg: '#fff8c5', fg: '#1f2328' },
  matchCurrent: { bg: '#f7a03c', fg: '#1f2328', bold: true },
  statusBar: { bg: '#eaeef2', fg: '#1f2328' },
  statusKey: { fg: '#0969da', bold: true },
  statusError: { fg: '#a11d33', bold: true },
  tocSelected: { bg: '#ddf4ff', fg: '#1f2328', bold: true },
  linkFocused: { fg: '#0969da', underline: true, bold: true },
}

export const THEMES: Record<string, Theme> = { dark, light }

export const DEFAULT_THEME = 'dark'

/**
 * Mengembalikan tema bernama `name`, atau tema default bila namanya tak dikenal.
 * Resolusi `auto` dilakukan di config.ts karena butuh membaca environment.
 */
export function resolveTheme(name?: string): Theme {
  if (name !== undefined && Object.hasOwn(THEMES, name)) return THEMES[name]!
  return THEMES[DEFAULT_THEME]!
}

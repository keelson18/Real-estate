import { createTheme, alpha } from '@mui/material'

/**
 * XProperty design tokens. Single source of truth for the MUI theme.
 * Tailwind utilities stay available for layout; the ramps below mirror the
 * palette used across the Tailwind classes so both systems read as one brand.
 */

const blue = {
  50: '#eff6ff', 100: '#dbeafe', 200: '#bfdbfe', 300: '#93c5fd',
  400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8',
  800: '#1e40af', 900: '#1e3a8a', 950: '#172554',
}
const teal = {
  50: '#f0fdfa', 100: '#ccfbf1', 200: '#99f6e4', 300: '#5eead4',
  400: '#2dd4bf', 500: '#14b8a6', 600: '#0d9488', 700: '#0f766e',
  800: '#115e59', 900: '#134e4a', 950: '#042f2e',
}
const amber = {
  50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d',
  400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309',
  800: '#92400e', 900: '#78350f', 950: '#451a03',
}
const emerald = {
  50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7',
  400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857',
  800: '#065f46', 900: '#064e3b', 950: '#022c22',
}
const rose = {
  50: '#fff1f2', 100: '#ffe4e6', 200: '#fecdd3', 300: '#fda4af',
  400: '#fb7185', 500: '#f43f5e', 600: '#e11d48', 700: '#be123c',
  800: '#9f1239', 900: '#881337', 950: '#4c0519',
}
const neutral = {
  50: '#fafafa', 100: '#f5f5f5', 200: '#e5e5e5', 300: '#d4d4d4',
  400: '#a3a3a3', 500: '#737373', 600: '#525252', 700: '#404040',
  800: '#262626', 900: '#171717', 950: '#0a0a0a',
}

const fontFamily = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

function buildTheme(mode) {
  const isDark = mode === 'dark'

  return createTheme({
    palette: {
      mode,
      primary: { ...blue, main: blue[600], light: blue[400], dark: blue[700], contrastText: '#ffffff' },
      secondary: { ...teal, main: isDark ? teal[400] : teal[600], contrastText: '#ffffff' },
      success: { ...emerald, main: isDark ? emerald[400] : emerald[600] },
      warning: { ...amber, main: isDark ? amber[400] : amber[600] },
      error: { ...rose, main: isDark ? rose[400] : rose[600] },
      info: { ...blue, main: blue[500] },
      grey: neutral,
      background: isDark
        ? { default: neutral[950], paper: neutral[900] }
        : { default: neutral[50], paper: '#ffffff' },
      text: isDark
        ? { primary: '#fafafa', secondary: neutral[400], disabled: neutral[600] }
        : { primary: neutral[900], secondary: neutral[500], disabled: neutral[400] },
      divider: isDark ? 'rgba(255,255,255,0.12)' : neutral[200],
      action: {
        hover: isDark ? alpha('#ffffff', 0.08) : alpha(neutral[900], 0.05),
        selected: isDark ? alpha(blue[400], 0.16) : alpha(blue[500], 0.08),
      },
    },
    shape: { borderRadius: 12 },
    spacing: 8,
    typography: {
      fontFamily,
      h1: { fontSize: '2.5rem', fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.025em' },
      h2: { fontSize: '2rem', fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.025em' },
      h3: { fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.02em' },
      h4: { fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.3, letterSpacing: '-0.02em' },
      h5: { fontSize: '1.0625rem', fontWeight: 700, lineHeight: 1.35 },
      h6: { fontSize: '1rem', fontWeight: 700, lineHeight: 1.4, letterSpacing: '-0.01em' },
      subtitle1: { fontWeight: 600, lineHeight: 1.5 },
      subtitle2: { fontWeight: 600, lineHeight: 1.5, fontSize: '0.875rem' },
      body1: { fontSize: '1rem', lineHeight: 1.5 },
      body2: { fontSize: '0.875rem', lineHeight: 1.5 },
      button: { fontFamily, fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
      caption: { fontSize: '0.75rem', lineHeight: 1.5 },
      overline: { fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.08em' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: { fontFamily },
          '::selection': { backgroundColor: alpha(blue[500], 0.25) },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 10, paddingInline: 16, paddingTop: 8, paddingBottom: 8 },
          sizeSmall: { paddingInline: 12, paddingTop: 5, paddingBottom: 5 },
          containedPrimary: {
            boxShadow: `0 1px 2px ${alpha(blue[900], 0.2)}`,
            '&:hover': { boxShadow: `0 4px 12px ${alpha(blue[600], 0.35)}` },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 16,
            backgroundImage: 'none',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : neutral[200]}`,
          },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiAppBar: {
        defaultProps: { color: 'inherit', elevation: 0 },
        styleOverrides: {
          root: {
            backgroundColor: isDark ? alpha(neutral[950], 0.85) : alpha('#ffffff', 0.85),
            backdropFilter: 'blur(12px)',
            borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : neutral[200]}`,
          },
        },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiOutlinedInput: {
        styleOverrides: { root: { borderRadius: 10 } },
      },
      MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: 8 } } },
      MuiTooltip: {
        defaultProps: { arrow: true },
        styleOverrides: { tooltip: { borderRadius: 8, fontSize: '0.75rem' } },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
      MuiDrawer: { styleOverrides: { paper: { backgroundImage: 'none' } } },
      MuiListItemButton: {
        styleOverrides: { root: { borderRadius: 10, paddingTop: 8, paddingBottom: 8 } },
      },
      MuiAlert: { styleOverrides: { root: { borderRadius: 12 } }, defaultProps: { variant: 'outlined' } },
      MuiSkeleton: { defaultProps: { animation: 'wave' } },
    },
  })
}

export { buildTheme, blue, teal, amber, emerald, rose, neutral }
export default buildTheme

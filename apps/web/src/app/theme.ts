import {
  createTheme,
  alpha,
  Palette,
  PaletteColor,
} from '@mui/material/styles';

// Palette tokens shared across the theme
const paletteTokens = {
  forest: '#34D399', // Mint Emerald (Primary)
  forestLight: '#6EE7B7',
  forestDark: '#10B981',
  iris: '#A78BFA', // Warm Coral (Carbs)
  amber: '#FBBF24', // Soft Gold (Calories)
  sage: '#38BDF8', // Cool Cyan (Protein)
  canvas: '#0F1412', // Deep Obsidian Pine background
  surface: '#18201D', // Elevated Slate Card
  ink: '#F1F5F3',
  inkMuted: '#94A39D',
  border: '#26332E',
};

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: paletteTokens.forest,
      light: paletteTokens.forestLight,
      dark: paletteTokens.forestDark,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: paletteTokens.iris,
      contrastText: '#FFFFFF',
    },
    success: {
      main: paletteTokens.sage,
    },
    warning: {
      main: paletteTokens.amber,
    },
    background: {
      default: paletteTokens.canvas,
      paper: paletteTokens.surface,
    },
    text: {
      primary: paletteTokens.ink,
      secondary: paletteTokens.inkMuted,
    },
    divider: paletteTokens.border,
  },

  shape: {
    borderRadius: 14,
  },

  typography: {
    fontFamily:
      'var(--macros-font-face), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: {
      fontWeight: 700,
      color: paletteTokens.ink,
    },
    h5: {
      fontWeight: 700,
    },
    h6: {
      fontWeight: 600,
    },
    subtitle1: {
      fontWeight: 600,
    },
    body1: {
      fontSize: '0.95rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.85rem',
      color: paletteTokens.inkMuted,
      fontVariantNumeric: 'tabular-nums',
    },
    button: {
      textTransform: 'none', // Kills the dated ALL-CAPS MUI default
      fontWeight: 600,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: paletteTokens.canvas,
          color: paletteTokens.ink,
          WebkitFontSmoothing: 'antialiased',
        },
      },
    },

    // Cards & Containers: Soft elevation instead of harsh gray outlines
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 16,
          border: `1px solid ${paletteTokens.border}`,
          boxShadow: '0 2px 12px rgba(24, 28, 26, 0.03)',
        },
        outlined: {
          border: `1px solid ${paletteTokens.border}`,
        },
      },
    },

    // Buttons
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
          padding: '10px 18px',
          transition: 'all 0.2s cubic-bezier(0.2, 0, 0, 1)',
        },
        outlined: {
          borderColor: paletteTokens.border,
          backgroundColor: paletteTokens.surface,
          '&:hover': {
            borderColor: paletteTokens.forest,
            backgroundColor: alpha(paletteTokens.forest, 0.04),
          },
        },
      },
      variants: [
        {
          props: { variant: 'contained', color: 'primary' },
          style: {
            '&:hover': {
              backgroundColor: paletteTokens.forestDark,
              transform: 'translateY(-1px)',
            },
          },
        },
        {
          props: { variant: 'outlined', color: 'primary' },
          style: {
            borderColor: alpha(paletteTokens.forest, 0.35),
            backgroundColor: alpha(paletteTokens.forest, 0.03),
            '&:hover': {
              borderColor: paletteTokens.forest,
              backgroundColor: alpha(paletteTokens.forest, 0.08),
            },
          },
        },
      ],
    },

    // Main Food Input Box: Clean white card feel with focus glow
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: paletteTokens.surface,
          borderRadius: 16,
          boxShadow: '0 2px 10px rgba(24, 28, 26, 0.03)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: paletteTokens.border,
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: alpha(paletteTokens.forest, 0.5),
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: paletteTokens.forest,
            borderWidth: 1.5,
            boxShadow: `0 0 0 4px ${alpha(paletteTokens.forest, 0.1)}`,
          },
        },
      },
    },

    // Macro Progress Bars: Thicker, rounded, modern pill tracks
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 8,
          borderRadius: 999,
          backgroundColor: alpha(paletteTokens.ink, 0.07),
        },
        bar: {
          borderRadius: 999,
        },
      },
    },

    // Subtle Icon Buttons (Edit, Delete, Date arrows)
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          color: paletteTokens.inkMuted,
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: alpha(paletteTokens.forest, 0.08),
            color: paletteTokens.forest,
          },
        },
        colorPrimary: {
          color: paletteTokens.forest,
          '&:hover': {
            backgroundColor: alpha(paletteTokens.forest, 0.12),
            color: paletteTokens.forestLight,
          },
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        label: {
          fontSize: '0.8rem', // or ...theme.typography.caption
          fontWeight: 500,
        },
      },
    },
  },
});

export type ThemeColor = {
  [K in keyof Palette]: Palette[K] extends PaletteColor ? K : never;
}[keyof Palette];

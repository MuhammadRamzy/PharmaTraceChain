// Modern Industrial Theme for Pharmaceutical System
export const INDUSTRIAL_THEME = {
  // Primary Colors - Industrial Blue-Gray
  primary: '#1E3A5F',        // Deep industrial blue
  primaryLight: '#2D4F7C',    // Lighter blue for hovers
  primaryDark: '#0F1F35',     // Darker for headers
  
  // Accent Colors
  accent: '#00A8CC',          // Cyan accent for actions
  accentHover: '#0097B5',     // Darker cyan on hover
  
  // Status Colors
  success: '#10B981',         // Green for success
  warning: '#F59E0B',          // Amber for warnings
  danger: '#EF4444',           // Red for errors
  info: '#3B82F6',            // Blue for info
  
  // Neutral Colors
  background: '#F5F7FA',      // Light gray background
  surface: '#FFFFFF',         // White for cards
  surfaceElevated: '#FAFBFC', // Slightly elevated surfaces
  
  // Text Colors
  textPrimary: '#111827',    // Almost black for primary text
  textSecondary: '#6B7280',   // Gray for secondary text
  textTertiary: '#9CA3AF',    // Light gray for hints
  
  // Borders & Dividers
  border: '#E5E7EB',          // Light border
  borderLight: '#F3F4F6',     // Very light border
  divider: '#D1D5DB',         // Divider lines
  
  // Shadows
  shadowSm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  shadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
  shadowMd: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
  shadowLg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
  shadowXl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  
  // Spacing
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
  
  // Typography
  fontFamily: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  },
  
  // Border Radius
  radius: {
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    full: '9999px',
  },
  
  // Transitions
  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
};

// Common component styles
export const componentStyles = {
  card: {
    background: INDUSTRIAL_THEME.surface,
    borderRadius: INDUSTRIAL_THEME.radius.lg,
    padding: INDUSTRIAL_THEME.spacing.xl,
    boxShadow: INDUSTRIAL_THEME.shadow,
    border: `1px solid ${INDUSTRIAL_THEME.border}`,
  },
  
  input: {
    width: '100%',
    padding: '12px 16px',
    border: `1px solid ${INDUSTRIAL_THEME.border}`,
    borderRadius: INDUSTRIAL_THEME.radius.md,
    fontSize: '14px',
    fontFamily: INDUSTRIAL_THEME.fontFamily.sans,
    color: INDUSTRIAL_THEME.textPrimary,
    background: INDUSTRIAL_THEME.surface,
    transition: INDUSTRIAL_THEME.transition,
    outline: 'none',
  },
  
  inputFocus: {
    borderColor: INDUSTRIAL_THEME.accent,
    boxShadow: `0 0 0 3px ${INDUSTRIAL_THEME.accent}20`,
  },
  
  button: {
    padding: '12px 24px',
    borderRadius: INDUSTRIAL_THEME.radius.md,
    fontSize: '14px',
    fontWeight: '600',
    border: 'none',
    cursor: 'pointer',
    transition: INDUSTRIAL_THEME.transition,
    fontFamily: INDUSTRIAL_THEME.fontFamily.sans,
  },
  
  buttonPrimary: {
    background: INDUSTRIAL_THEME.accent,
    color: '#FFFFFF',
  },
  
  buttonPrimaryHover: {
    background: INDUSTRIAL_THEME.accentHover,
    transform: 'translateY(-1px)',
    boxShadow: INDUSTRIAL_THEME.shadowMd,
  },
  
  buttonSecondary: {
    background: INDUSTRIAL_THEME.surface,
    color: INDUSTRIAL_THEME.textPrimary,
    border: `1px solid ${INDUSTRIAL_THEME.border}`,
  },
  
  label: {
    display: 'block',
    marginBottom: INDUSTRIAL_THEME.spacing.sm,
    fontSize: '13px',
    fontWeight: '600',
    color: INDUSTRIAL_THEME.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '4px 12px',
    borderRadius: INDUSTRIAL_THEME.radius.full,
    fontSize: '12px',
    fontWeight: '600',
    fontFamily: INDUSTRIAL_THEME.fontFamily.sans,
  },
};


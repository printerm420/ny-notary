// AppConfig.js - Central configuration for state-specific settings
export const AppConfig = {
  // State-specific settings (change for cloning)
  stateName: 'California',
  examQuestions: 45,
  examTimeMinutes: 60,
  passingScore: 0.7, // 70%
  
  // Theme colors
  colors: {
    primary: '#0F172A',      // Navy
    accent: '#FACC15',       // Gold
    secondary: '#1E293B',    // Slate
    success: '#10B981',      // Green
    error: '#EF4444',        // Red
    background: '#F8FAFC',   // Light Gray
    white: '#FFFFFF',
    cardBg: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
  },
  
  // Typography
  fonts: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  
  // Spacing scale
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  
  // UI Strings
  strings: {
    appName: 'CA Notary Prep',
    unlockCTA: 'UNLOCK ALL EXAM QUESTIONS',
    unlockSubtitle: 'Get 200+ questions + detailed explanations',
    freeTestCTA: 'Take a free test',
    studyTab: 'Study',
    statsTab: 'Stats',
  },
};

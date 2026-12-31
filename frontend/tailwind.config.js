/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#080B14',
          secondary: '#101625',
          elevated: '#141B2D',
        },
        glass: {
          surface: 'rgba(255,255,255,0.06)',
          hover: 'rgba(255,255,255,0.10)',
          border: 'rgba(255,255,255,0.12)',
          strong: 'rgba(255,255,255,0.18)',
        },
        accent: {
          purple: '#8B5CF6',
          blue: '#38BDF8',
          pink: '#EC4899',
        },
        txt: {
          primary: '#F8FAFC',
          secondary: '#94A3B8',
          muted: '#64748B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Manrope', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Manrope', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.45)',
        'glow-purple': '0 0 28px rgba(139, 92, 246, 0.25)',
        'glow-blue': '0 0 28px rgba(56, 189, 248, 0.20)',
      },
      backdropBlur: {
        glass: '16px',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
}

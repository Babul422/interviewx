/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: '#0D0805',
          subtle: '#130B07',
          deep: '#080504',
          espresso: '#0D0805',
          chocolate: '#170F0B'
        },
        surface: {
          DEFAULT: '#170F0B',
          card: '#1A110D',
          elevated: '#22160F',
          highlight: '#2C1D14',
          border: '#2E1E14',
          borderLight: '#3E291B',
          borderGold: '#784E25'
        },
        gold: {
          light: '#FFF3D6',
          champagne: '#F5D88E',
          DEFAULT: '#ECC972',
          dark: '#C49B36',
          muted: '#8E6D24'
        },
        ivory: {
          DEFAULT: '#FAF3EF',
          light: '#FFFFFF',
          warm: '#F3EBE3',
          muted: '#BDAFA7',
          dark: '#7A6A61'
        },
        muted: {
          DEFAULT: '#BDAFA7',
          light: '#D4C8C2',
          dark: '#685A52'
        },
        crimson: {
          light: '#E05A44',
          DEFAULT: '#C84832',
          glow: '#D9533B',
          dark: '#9E3320',
          wine: '#240F0A'
        },
        terracotta: {
          DEFAULT: '#C84832',
          hover: '#D9533B',
          dark: '#9E3320'
        },
        semantic: {
          ok: '#86D99A',
          'ok-bg': 'rgba(134, 217, 154, 0.12)',
          bad: '#FF8A80',
          'bad-bg': 'rgba(255, 138, 128, 0.12)',
          warn: '#FFD27A',
          'warn-bg': 'rgba(255, 210, 122, 0.14)'
        }
      },
      fontFamily: {
        sans: ['Hanken Grotesk', 'Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Playfair Display', 'Cinzel', 'Georgia', 'serif'],
        cinzel: ['Cinzel', 'serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'monospace']
      },
      boxShadow: {
        'glow-gold': '0 0 25px -5px rgba(236, 201, 114, 0.35)',
        'glow-gold-lg': '0 0 45px -5px rgba(236, 201, 114, 0.45)',
        'card-dark': '0 12px 40px -10px rgba(0, 0, 0, 0.8), 0 0 1px 1px rgba(62, 41, 27, 0.6)',
        'gold-btn': '0 6px 20px -4px rgba(236, 201, 114, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.4)'
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'ambient-warm': 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(139, 69, 19, 0.15) 0%, rgba(13, 8, 5, 0) 80%)',
        'gold-gradient': 'linear-gradient(135deg, #F5D88E 0%, #ECC972 50%, #DEB855 100%)',
        'chocolate-card': 'linear-gradient(180deg, rgba(26, 17, 13, 0.95) 0%, rgba(20, 13, 9, 0.98) 100%)'
      }
    }
  },
  plugins: []
};

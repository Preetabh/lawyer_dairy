import type { Config } from 'tailwindcss';

const unifiedFonts = [
  'var(--font-inter)',
  'var(--font-noto-sans-devanagari)',
  'system-ui',
  'sans-serif'
];

const config: Config = {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Brand Navy Blue #1B2A4A
        navy: {
          950: '#111B30',
          900: '#1B2A4A',
          800: '#24375E',
          700: '#2F4674',
          100: '#E8ECF4',
          50: '#F3F5FA'
        },
        forest: {
          950: '#111B30',
          900: '#1B2A4A',
          800: '#24375E',
          700: '#2F4674',
          600: '#3B568C'
        },
        // Gold Accent #C9A24B (gold text only on navy backgrounds)
        gold: {
          DEFAULT: '#C9A24B',
          500: '#C9A24B',
          400: '#D4B365',
          600: '#A98432'
        },
        brass: {
          500: '#C9A24B',
          600: '#1F2937',
          400: '#D4B365',
          100: '#F8F3E6'
        },
        ivory: {
          50: '#FFFFFF',
          100: '#F8F7F4',
          200: '#F1EFEA',
          300: '#E5E7EB'
        },
        ink: {
          DEFAULT: '#14213d',
          secondary: '#4B5563'
        },
        deep: '#0e172e',
        accent: '#c8470f',
        muted: '#565d6f',
        line: '#e9ebf1',
        soft: '#f6f1ee',
        'on-dark': '#d5dae8',
        app: {
          navy: '#1b2a4a',
          deep: '#111b30',
          brass: '#c9a24b',
          bg: '#f2f4f8',
          line: '#e5e8ef',
          gray: '#4b5563',
          red: '#b91c1c',
          green: '#166534',
          blue: '#1d4ed8',
          orange: '#b45309'
        },
        status: {
          today: '#D97706',
          upcoming: '#2563EB',
          disposed: '#15803D',
          urgent: '#B91C1C'
        }
      },
      animation: {
        rise: 'rise 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.16s both',
        slide: 'slide 0.8s cubic-bezier(0.22, 1, 0.36, 1) both',
        float: 'float 2.4s ease-in-out 2'
      },
      fontFamily: {
        // Strictly Inter (English) + Noto Sans Devanagari (Hindi) everywhere except logo
        heading: unifiedFonts,
        serif: unifiedFonts,
        sans: unifiedFonts,
        mono: unifiedFonts
      },
      borderRadius: {
        DEFAULT: '8px',
        lg: '8px'
      }
    }
  },
  plugins: []
};

export default config;

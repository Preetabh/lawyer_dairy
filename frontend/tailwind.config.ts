import type { Config } from 'tailwindcss';

const unifiedFonts = [
  'var(--font-inter)',
  'var(--font-noto-sans-devanagari)',
  'system-ui',
  'sans-serif'
];

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}'
  ],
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
          DEFAULT: '#1F2937',
          secondary: '#4B5563'
        },
        status: {
          today: '#D97706',
          upcoming: '#2563EB',
          disposed: '#15803D',
          urgent: '#B91C1C'
        }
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

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        parchment: {
          50: '#faf8f3',
          100: '#f4ede0',
          200: '#e8dbbf',
          300: '#dac39a',
          400: '#caaa74',
          500: '#b89153',
          600: '#9b743e',
          700: '#7c5932',
          800: '#64472c',
          900: '#523a26',
        },
        gold: {
          DEFAULT: '#d4af37',
          light: '#f3e5ab',
          dark: '#aa820a',
          muted: '#c5a059',
        },
        charcoal: {
          950: '#0a0d13',
          900: '#10141d',
          850: '#151b27',
          800: '#1b2332',
          700: '#263145',
          600: '#394760',
          500: '#526382',
        },
        antique: {
          crimson: '#8b1e23',
          imperial: '#6b1724',
          lapis: '#1c3b57',
          bronze: '#8c5e32',
          emerald: '#1c4a3b',
          ochre: '#a66a1e',
          terracotta: '#9b3e2b',
        }
      },
      fontFamily: {
        serif: ['"Cinzel"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        display: ['"Cinzel Decorative"', '"Cinzel"', 'serif'],
        sans: ['"Inter"', '"IBM Plex Sans"', 'sans-serif'],
      },
      boxShadow: {
        'museum': '0 10px 30px -5px rgba(0, 0, 0, 0.7), 0 0 1px 1px rgba(212, 175, 55, 0.2)',
        'glow-gold': '0 0 15px rgba(212, 175, 55, 0.35)',
      }
    },
  },
  plugins: [],
}

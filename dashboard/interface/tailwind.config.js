/** @type {import('tailwindcss').Config} */
export default {
content: {
  relative: true,
  files: [
    './index.html',
    './main.jsx',
    './App.jsx',
    './layout/**/*.{js,jsx,ts,tsx}',
    './shared/**/*.{js,jsx,ts,tsx}',
    './pages/**/*.{js,jsx,ts,tsx}',
    './context/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
},
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        nexus: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
          950: '#2e1065',
        },
        accent: {
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
        },
        surface: {
          0: '#0b0b0f',
          50: '#111118',
          100: '#17171f',
          200: '#1e1e28',
          300: '#262632',
          400: '#31313f',
          500: '#3f3f52',
        },
      },
      borderRadius: {
        card: '0.875rem',
        pill: '9999px',
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px -12px rgba(0,0,0,0.6)',
        focus: '0 0 0 3px rgba(139,92,246,0.35)',
      },
    },
  },
  plugins: [],
};

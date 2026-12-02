/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Evergreen brand green (matches the Figma)
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        // Dark UI: sidebar, primary buttons, headings
        ink: {
          700: '#2a3240',
          800: '#1c2431',
          900: '#101722',
          950: '#070b13',
        },
        canvas: '#f6f8f7',
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 23, 34, 0.04)',
        pop: '0 12px 32px -8px rgba(16, 23, 34, 0.18)',
      },
    },
  },
  plugins: [],
};

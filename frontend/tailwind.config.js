/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        'restaurant-display': ['Cormorant Garamond', 'Georgia', 'serif'],
        'restaurant-sans': ['DM Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        restaurant: {
          burgundy: '#8F101C',
          red: '#C51E2A',
          cream: '#FFF8F0',
          charcoal: '#211B19',
          gold: '#D9A441',
          white: '#FFFFFF',
        },
        brand: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.03)',
        'card-hover': '0 6px 16px -4px rgb(15 23 42 / 0.08), 0 2px 6px -2px rgb(15 23 42 / 0.04)',
      },
    },
  },
  plugins: [],
};

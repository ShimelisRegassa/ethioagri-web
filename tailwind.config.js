/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7f1',
          100: '#d5ecdc',
          200: '#aed9bd',
          500: '#2d7a47',
          600: '#226338',
          700: '#194d2c',
          800: '#133b22',
          900: '#0d2917',
          950: '#081b0f',
        },
        earth: {
          50: '#faf6ef',
          100: '#f2e8d5',
          500: '#b87d32',
          600: '#946123',
        },
      },
    },
  },
  plugins: [],
};

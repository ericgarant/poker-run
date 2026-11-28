/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        felt: { 950: '#03241a', 900: '#063b2a', 800: '#0a4d37', 700: '#0f5f44', 600: '#157553' },
        ivory: { 50: '#fffdf7', 100: '#fbf6e9', 200: '#f3ead2' },
        gold: { 300: '#f7dc8b', 400: '#efc75e', 500: '#d4a63a', 600: '#b0852a' },
        ink: '#1b1b1f',
        suitred: '#c4202f',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};

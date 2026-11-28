/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brass: '#d4a243',
        workshop: '#1a1412',
        parchment: '#f5ead6',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // MS Tech brand palette — professional, clean, restrained
        ms: {
          red:    '#c0392b',   // deeper, less neon — classic tech red
          'red-hover': '#a93226',
          dark:   '#1a1a2e',   // deep navy-black sidebar
          'dark-2': '#16213e', // slightly lighter sidebar hover
          'dark-3': '#0f3460', // accent hover on sidebar
          silver: '#ecf0f1',
          'silver-2': '#bdc3c7',
        },
      },
    },
  },
  plugins: [],
};

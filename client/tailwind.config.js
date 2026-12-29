/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // violet accent (the 'brand' name keeps every existing component in step)
        brand: {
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
        },
        // dark navy identity for the sidebar, hero and footer
        navy: {
          50: '#f1f4fb',
          100: '#dde5f5',
          200: '#bccbe8',
          300: '#93a8d6',
          400: '#6a82bd',
          500: '#4a629e',
          600: '#384c80',
          700: '#2c3b64',
          800: '#1f2a47',
          900: '#121a30',
          950: '#0b1224',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

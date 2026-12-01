/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        marine: {
          950: '#06101F',
          900: '#0A192F',
          800: '#112240',
          700: '#1B3358',
          600: '#233554',
        },
        coolant: {
          400: '#48CAE4',
          500: '#00B4D8',
          600: '#0096C7',
        },
        frost: {
          50: '#F0F9FF',
          100: '#E0F2FE',
          200: '#BAE6FD',
        },
        alert: {
          500: '#EF233C',
          600: '#D90429',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

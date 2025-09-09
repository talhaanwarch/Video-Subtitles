import type { Config } from 'tailwindcss';

export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#5b8def',
          dark: '#3a6bdc',
        },
      },
    },
  },
  plugins: [],
} satisfies Config;


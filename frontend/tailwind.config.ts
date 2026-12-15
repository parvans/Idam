import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        hearth: {
          cream: '#faf6f0',
          sand: '#f2eadf',
          stone: '#e5dac9',
          bark: '#3d2f24',
          ink: '#221a14',
          ember: '#e0643b',
          amber: '#f0a24b',
          sage: '#3b8c6e',
          sky: '#4b86b4',
          rose: '#d9534f',
        },
      },
      boxShadow: {
        dock: '0 12px 36px -8px rgba(34, 26, 20, 0.18), 0 2px 8px rgba(34, 26, 20, 0.08)',
        card: '0 6px 20px -4px rgba(34, 26, 20, 0.1)',
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'system-ui',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;

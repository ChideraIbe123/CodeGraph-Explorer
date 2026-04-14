import type { Config } from 'tailwindcss';

export default {
  theme: {
    extend: {
      colors: {
        canvas: '#0a0a0f',
        chrome: '#11131a',
        accent: '#4f8ff7',
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 60px rgba(79, 143, 247, 0.28)',
      },
    },
  },
} satisfies Config;

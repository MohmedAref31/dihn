import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        cairo: ['var(--font-cairo)', 'Segoe UI', 'Tahoma', 'sans-serif'],
        ruqaa: ['var(--font-ruqaa)', 'serif'],
      },
      colors: {
        obsidian: '#121012',
        monolith: '#1E191D',
        crimson: '#E12D48',
        amberCheckpoint: '#E09F3E',
        emeraldWin: '#34A876',
      },
    },
  },
  plugins: [],
};

export default config;

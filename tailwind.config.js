/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: 'class', // We will control this manually or with system pref
    content: [
        "./src/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            // Navy & Marigold
            colors: {
                white: '#ffffff',
                black: '#1a1c2b',
                gray: { 50: '#f6f6f9', 100: '#eeeef3', 200: '#e3e2e8', 300: '#cccbd6', 400: '#979aad', 500: '#676b80', 600: '#4b4f66', 700: '#373b52', 800: '#262a3e', 900: '#1a1c2b', 950: '#10121e' },
                stone: { 50: '#f6f6f9', 100: '#eeeef3', 200: '#e3e2e8', 300: '#cccbd6', 400: '#979aad', 500: '#676b80', 600: '#4b4f66', 700: '#373b52', 800: '#262a3e', 900: '#1a1c2b', 950: '#10121e' },
                slate: { 50: '#f6f6f9', 100: '#eeeef3', 200: '#e3e2e8', 300: '#cccbd6', 400: '#979aad', 500: '#676b80', 600: '#4b4f66', 700: '#373b52', 800: '#262a3e', 900: '#1a1c2b', 950: '#10121e' },
                neutral: { 50: '#f2f1ee', 100: '#e4e3df', 200: '#cfcec9', 300: '#b0afab', 400: '#898a8c', 500: '#65666b', 600: '#484a50', 700: '#3a3c42', 800: '#37393e', 900: '#242529', 950: '#1b1c1f' },
                emerald: { 50: 'rgb(var(--acc-50) / <alpha-value>)', 100: 'rgb(var(--acc-100) / <alpha-value>)', 200: 'rgb(var(--acc-200) / <alpha-value>)', 300: 'rgb(var(--acc-300) / <alpha-value>)', 400: 'rgb(var(--acc-400) / <alpha-value>)', 500: 'rgb(var(--acc-500) / <alpha-value>)', 600: 'rgb(var(--acc-600) / <alpha-value>)', 700: 'rgb(var(--acc-700) / <alpha-value>)', 800: 'rgb(var(--acc-800) / <alpha-value>)', 900: 'rgb(var(--acc-900) / <alpha-value>)', 950: 'rgb(var(--acc-950) / <alpha-value>)' },
                pink: { 50: '#fefaee', 100: '#fdf3d8', 200: '#fae5ad', 300: '#f4d27a', 400: '#e8b846', 500: '#d99a1e', 600: '#b57d12', 700: '#8e6210', 800: '#6e4c10', 900: '#523a10', 950: '#2f2108' },
                violet: { 50: '#fefaee', 100: '#fdf3d8', 200: '#fae5ad', 300: '#f4d27a', 400: '#e8b846', 500: '#d99a1e', 600: '#b57d12', 700: '#8e6210', 800: '#6e4c10', 900: '#523a10', 950: '#2f2108' },
            },
            fontFamily: {
                sans: ['var(--font-serif)', 'Georgia', 'serif'],
                serif: ['var(--font-serif)'],
                mono: ['var(--font-mono)'],
            },
        },
    },
    plugins: [
        require('@tailwindcss/typography'),
    ],
};
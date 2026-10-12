module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        navy: { 950: '#0b1d30', 900: '#10263e', 800: '#193651' },
        brand: { 50: '#eef6ff', 100: '#dcecff', 500: '#2985db', 600: '#1769be', 700: '#15569b' }
      },
      boxShadow: { panel: '0 10px 32px rgba(15,35,62,.055)' }
    }
  },
  plugins: []
};

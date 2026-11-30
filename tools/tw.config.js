// Tailwind build for the app (replaces the in-browser Play CDN). Run: npm run css (from tools/).
const path = require('path');
module.exports = {
  content: [path.join(__dirname, '..', 'index.html'), path.join(__dirname, '..', 'js', '**', '*.js')],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: { cardiac: '#ef4444', overlap: '#f59e0b', vascular: '#0ea5e9', venous: '#6366f1' }
    }
  }
};

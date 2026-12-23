/** Configuración de Tailwind. Al cambiar clases en index.html o app.js, regenerar tailwind.css con `npm run build:css`. */
module.exports = {
  content: ['./index.html', './app.js'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        corrientes: {
          gold: '#c59b27',
          navy: '#0f2744',
        },
      },
    },
  },
};

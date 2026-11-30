/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#101C32',
        secondary: '#1F7175',
        accent: '#E7D5B5',
        background: '#F7F3EA',
        text: '#1E2532',
        copper: '#A94B32',
        sand: '#E7D5B5',
        turquoise: '#278C91',
      },
    },
  },
  plugins: [],
};

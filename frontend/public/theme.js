// Runs before the page is drawn, so the wrong colors never flash up. See src/theme.ts.
const theme = localStorage.getItem('theme')
if (theme) document.documentElement.dataset.theme = theme

// Entrada de la API en Vercel: la misma aplicación Express de backend/ como una sola función.
// vercel.json envía aquí /api/* y /uploads/*; el resto de la web son archivos estáticos.
require('../backend/src/config/vercel');
module.exports = require('../backend/src/app');

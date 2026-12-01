// Vercel serverless entry point. vercel.json rewrites every request to this
// function; Express then routes it by its original path (/api/...).
module.exports = require('../src/app');

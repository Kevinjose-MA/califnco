// Local development server. Listens on all network interfaces (0.0.0.0) so a
// phone on the same Wi-Fi can reach it at http://<your-PC-IP>:3000.
const os = require('os');
const app = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, '0.0.0.0', (err) => {
  // Express 5 passes listen errors (e.g. port already in use) to this callback.
  if (err) {
    console.error(
      err.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use. Is the API already running in another terminal?`
        : `Could not start: ${err.message}`
    );
    process.exit(1);
  }
  const lan = Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${PORT}`);
  console.log(`AquaPure API running:\n  local:   http://localhost:${PORT}/api/health`);
  for (const url of lan) console.log(`  network: ${url}/api/health`);
});

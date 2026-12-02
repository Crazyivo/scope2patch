// Deliberately vulnerable teaching fixture. Synthetic data only; loopback binding only.
import http from 'node:http';
export async function startLab() {
  const invoices = new Map([
    [
      'invoice-alice',
      { id: 'invoice-alice', owner: 'alice', marker: 'S2P_CANARY_invoice_alice', total: 42 },
    ],
  ]);
  const actors = new Map([
    ['s2p_lab_alice', 'alice'],
    ['s2p_lab_bob', 'bob'],
  ]);
  const server = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.setHeader('cache-control', 'no-store');
    const actor = actors.get((req.headers.authorization ?? '').replace(/^Bearer /, ''));
    if (!actor) {
      res.writeHead(401);
      res.end(JSON.stringify({ error: 'unauthenticated' }));
      return;
    }
    if (req.method !== 'GET' || req.url !== '/invoices/invoice-alice') {
      res.writeHead(404);
      res.end('{}');
      return;
    }
    const invoice = invoices.get('invoice-alice');
    // SCOPE2PATCH_LAB_GUARD: demo replaces this one ownership guard.
    if (!invoice) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'not found' }));
      return;
    }
    res.end(JSON.stringify(invoice));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

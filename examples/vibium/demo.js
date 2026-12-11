import { createServer } from 'node:http';

// A local fixture: submission injects an email through a Node callback, not SMTP.
export async function startOrderForm(email, onOrder) {
  const server = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET' && req.url === '/') {
      res.end(`<!doctype html><html lang="en"><meta charset="utf-8">
        <title>Test order</title><h1>Place a test order</h1>
        <form method="post" action="/order">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" required>
          <button type="submit">Place order</button>
        </form></html>`);
      return;
    }
    if (req.method !== 'POST' || req.url !== '/order') {
      res.writeHead(404).end('Not found');
      return;
    }
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) {
          res.writeHead(413).end('Form too large');
          return;
        }
      }
      // Only this test's recipient can trigger injection.
      if (new URLSearchParams(body).get('email') !== email) {
        res.writeHead(400).end('Use the test email address');
        return;
      }
      await onOrder();
      res.end('<!doctype html><html lang="en"><title>Order placed</title><h1>Order placed</h1></html>');
    } catch {
      // Never send SDK errors or credentials to the browser.
      res.writeHead(500).end('Could not place the test order');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

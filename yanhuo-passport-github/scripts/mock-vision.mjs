import http from 'node:http';

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/v1/chat/completions') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        const content = parsed.messages?.[1]?.content;
        const imageCount = Array.isArray(content)
          ? content.filter((part) => part.type === 'image_url').length
          : 0;
        console.log(`[mock-vision] model=${parsed.model} images=${imageCount}`);
      } catch {
        // Ignore malformed debug logs.
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  findings: [
                    {
                      stepKey: 'front',
                      kind: 'scratch',
                      severity: 'minor',
                      location: '屏幕右下角',
                      description: '模拟视觉服务：屏幕右下角可见一条细划痕。',
                      confidence: 0.87,
                    },
                  ],
                }),
              },
            },
          ],
        }),
      );
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(8791, '127.0.0.1', () => {
  console.log('[mock-vision] listening on http://127.0.0.1:8791');
});

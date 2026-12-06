// Falsk Anthropic-server til lokal test af proxyen – kalder ALDRIG det rigtige API.
// Kør: node test/mock-anthropic.mjs  (lytter på http://localhost:8788)
// og sæt UPSTREAM_URL=http://localhost:8788/v1/messages i .dev.vars
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT || 8788);

createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    let parsed = {};
    try {
      parsed = JSON.parse(body);
    } catch {
      /* ignore */
    }
    console.log(
      JSON.stringify({
        method: req.method,
        url: req.url,
        headers: req.headers,
        model: parsed.model,
        max_tokens: parsed.max_tokens,
        bytes: body.length,
      }),
    );
    res.writeHead(200, { 'content-type': 'application/json', 'request-id': 'req_mock_1' });
    res.end(
      JSON.stringify({
        id: 'msg_mock_1',
        type: 'message',
        role: 'assistant',
        model: parsed.model,
        content: [{ type: 'text', text: 'Hej fra den falske server bag proxyen! 👋' }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 10 },
      }),
    );
  });
}).listen(PORT, () => console.log(`Falsk Anthropic lytter på http://localhost:${PORT}`));

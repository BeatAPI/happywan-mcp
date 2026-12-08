import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';

/** Spawn the compiled stdio MCP server and exchange newline-delimited JSON-RPC messages */
function startStdioClient() {
  const child = spawn(process.execPath, ['dist/index.js'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, BEATAPI_API_KEY: '' },
  });

  let buffer = '';
  const pending = new Map();

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const resolve = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });

  let seq = 1;
  const request = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = seq++;
      const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), 8000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  const notify = (method, params = {}) => {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  };

  const close = () => {
    child.kill('SIGTERM');
  };

  return { request, notify, close };
}

test('MCP stdio handshake, tools/list, pricing estimator, and validation work with zero API key', async () => {
  const client = startStdioClient();
  try {
    // 1. Initialize
    const init = await client.request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test-harness', version: '1.0.0' },
    });
    assert.equal(init.result.serverInfo.name, 'beatapi-happywan-mcp');
    client.notify('notifications/initialized');

    // 2. List tools (must expose all 8 tools cleanly)
    const listed = await client.request('tools/list');
    const names = listed.result.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      'happywan_get_task',
      'happywan_image_to_video',
      'happywan_pricing_and_specs',
      'happywan_reference_to_video',
      'happywan_text_to_video',
      'happywan_upload_file',
      'happywan_video_edit',
      'happywan_video_extend',
    ]);

    // 3. Call read-only pricing & specs tool with zero API key
    const priceRes = await client.request('tools/call', {
      name: 'happywan_pricing_and_specs',
      arguments: { resolution: '1080p', duration_seconds: 8, reference_video_seconds: 5 },
    });
    assert.equal(priceRes.result.isError, undefined);
    const parsedPrice = JSON.parse(priceRes.result.content[0].text);
    assert.equal(parsedPrice.estimate.total_billed_seconds, 13);
    assert.equal(parsedPrice.estimate.rate_per_second_usd, 0.1412);
    assert.equal(parsedPrice.specs.maxReferences.total, 70);

    // 4. Reject audio-only reference_to_video cleanly before network call
    const badRef = await client.request('tools/call', {
      name: 'happywan_reference_to_video',
      arguments: {
        prompt: 'Speak over audio',
        reference_audios: ['https://example.com/voice.mp3'],
      },
    });
    assert.equal(badRef.result.isError, true);
    assert.match(badRef.result.content[0].text, /missing_visual_reference/);

    // 5. Return actionable missing_api_key error when calling generation without key
    const noKey = await client.request('tools/call', {
      name: 'happywan_text_to_video',
      arguments: { prompt: 'A falcon diving through a sunlit market' },
    });
    assert.equal(noKey.result.isError, true);
    assert.match(noKey.result.content[0].text, /BEATAPI_API_KEY is not set/);
  } finally {
    client.close();
  }
});

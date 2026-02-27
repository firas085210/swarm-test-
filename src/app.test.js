const test = require('node:test');
const assert = require('node:assert/strict');

const app = require('./app');
const {
  ANSI_COLORS,
  clearRequestLogs,
  getColorForStatus
} = require('./requestLogger');
const { validate: uuidValidate } = require('uuid');

function startServer() {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
}

function stopServer(server) {
  return new Promise((resolve, reject) => {
    server.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}

function buildUrl(server, path) {
  const { port } = server.address();
  return `http://127.0.0.1:${port}${path}`;
}

test('adds X-Request-Id header with a UUID value', { concurrency: false }, async () => {
  clearRequestLogs();
  const server = await startServer();

  try {
    const response = await fetch(buildUrl(server, '/health'));

    assert.equal(response.status, 200);
    const requestId = response.headers.get('x-request-id');
    assert.ok(requestId);
    assert.equal(uuidValidate(requestId), true);
  } finally {
    await stopServer(server);
  }
});

test('GET /logs returns recent requests with required fields', { concurrency: false }, async () => {
  clearRequestLogs();
  const server = await startServer();

  try {
    await fetch(buildUrl(server, '/health'));
    await fetch(buildUrl(server, '/tasks'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'test task' })
    });

    const logsResponse = await fetch(buildUrl(server, '/logs'));
    const logs = await logsResponse.json();

    assert.equal(logsResponse.status, 200);
    assert.equal(logs.length, 2);
    assert.equal(logs[0].method, 'GET');
    assert.equal(logs[0].url, '/health');
    assert.equal(logs[0].statusCode, 200);
    assert.equal(typeof logs[0].responseTimeMs, 'number');
    assert.equal(logs[1].method, 'POST');
    assert.equal(logs[1].url, '/tasks');
    assert.equal(logs[1].statusCode, 201);
    assert.equal(typeof logs[1].responseTimeMs, 'number');
  } finally {
    await stopServer(server);
  }
});

test('GET /logs returns only the last 50 requests', { concurrency: false }, async () => {
  clearRequestLogs();
  const server = await startServer();

  try {
    for (let i = 0; i < 55; i += 1) {
      await fetch(buildUrl(server, `/health?i=${i}`));
    }

    const logsResponse = await fetch(buildUrl(server, '/logs'));
    const logs = await logsResponse.json();

    assert.equal(logsResponse.status, 200);
    assert.equal(logs.length, 50);
    assert.equal(logs[0].url, '/health?i=5');
    assert.equal(logs[49].url, '/health?i=54');
  } finally {
    await stopServer(server);
  }
});

test('applies expected ANSI colors by status code and logs colored output', { concurrency: false }, async () => {
  clearRequestLogs();

  assert.equal(getColorForStatus(200), ANSI_COLORS.green);
  assert.equal(getColorForStatus(302), ANSI_COLORS.yellow);
  assert.equal(getColorForStatus(404), ANSI_COLORS.red);
  assert.equal(getColorForStatus(500), ANSI_COLORS.red);

  const server = await startServer();
  const originalConsoleLog = console.log;
  const messages = [];

  console.log = (message) => {
    messages.push(String(message));
  };

  try {
    await fetch(buildUrl(server, '/health'));
    await fetch(buildUrl(server, '/does-not-exist'));
  } finally {
    console.log = originalConsoleLog;
    await stopServer(server);
  }

  assert.ok(messages.some((message) => message.includes(ANSI_COLORS.green) && message.includes('GET /health 200')));
  assert.ok(messages.some((message) => message.includes(ANSI_COLORS.red) && message.includes('GET /does-not-exist 404')));
});

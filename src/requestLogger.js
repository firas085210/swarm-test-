const { v4: uuidv4 } = require('uuid');

const MAX_LOG_ENTRIES = 50;
const requestLogs = [];

const ANSI_COLORS = {
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  reset: '\x1b[0m'
};

function getColorForStatus(statusCode) {
  if (statusCode >= 200 && statusCode < 300) return ANSI_COLORS.green;
  if (statusCode >= 300 && statusCode < 400) return ANSI_COLORS.yellow;
  return ANSI_COLORS.red;
}

function addRequestLog(entry) {
  requestLogs.push(entry);
  if (requestLogs.length > MAX_LOG_ENTRIES) {
    requestLogs.shift();
  }
}

function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  const requestId = uuidv4();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const responseTimeMs = Number(durationMs.toFixed(2));

    const entry = {
      requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      responseTimeMs,
      timestamp: new Date().toISOString()
    };

    addRequestLog(entry);

    const color = getColorForStatus(res.statusCode);
    console.log(
      `${color}${req.method} ${req.originalUrl} ${res.statusCode} ${responseTimeMs}ms${ANSI_COLORS.reset}`
    );
  });

  next();
}

function getRecentRequestLogs(limit = MAX_LOG_ENTRIES) {
  return requestLogs.slice(-limit);
}

function clearRequestLogs() {
  requestLogs.length = 0;
}

module.exports = {
  ANSI_COLORS,
  clearRequestLogs,
  getColorForStatus,
  getRecentRequestLogs,
  requestLogger
};

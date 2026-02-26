const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const http = require('http');

const PORT = 3001; // Use different port for testing
let server;
let app;
let authToken;

// Helper function to make HTTP requests
const makeRequest = (method, path, data = null, headers = {}) => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: PORT,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const jsonBody = body ? JSON.parse(body) : null;
          resolve({ statusCode: res.statusCode, body: jsonBody, headers: res.headers });
        } catch (e) {
          resolve({ statusCode: res.statusCode, body, headers: res.headers });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
};

// Setup and teardown
beforeEach(async () => {
  // Set test environment
  process.env.NODE_ENV = 'test';

  // Clear require cache to get fresh app instance
  delete require.cache[require.resolve('./index')];
  app = require('./index');

  // Start server for each test
  server = app.listen(PORT);
  authToken = null;

  // Wait a bit for server to be ready
  await new Promise(resolve => setTimeout(resolve, 100));

  // Reset in-memory stores
  await makeRequest('POST', '/test/reset');
});

afterEach(async () => {
  if (server) {
    server.close();
    server = null;
  }
  // Wait for server to fully close
  await new Promise(resolve => setTimeout(resolve, 100));
});

describe('Authentication System', () => {

  describe('Health Check', () => {
    test('should return health status', async () => {
      const response = await makeRequest('GET', '/health');
      assert.strictEqual(response.statusCode, 200);
      assert.strictEqual(response.body.status, 'ok');
      assert.ok(response.body.timestamp);
    });
  });

  describe('User Registration', () => {
    test('should register new user successfully', async () => {
      const userData = { username: 'testuser', password: 'password123' };
      const response = await makeRequest('POST', '/auth/register', userData);

      assert.strictEqual(response.statusCode, 201);
      assert.strictEqual(response.body.message, 'User registered successfully');
      assert.strictEqual(response.body.username, 'testuser');
      assert.ok(response.body.userId);
    });

    test('should reject registration with missing username', async () => {
      const userData = { password: 'password123' };
      const response = await makeRequest('POST', '/auth/register', userData);

      assert.strictEqual(response.statusCode, 400);
      assert.strictEqual(response.body.error, 'Username and password are required');
    });

    test('should reject registration with missing password', async () => {
      const userData = { username: 'testuser' };
      const response = await makeRequest('POST', '/auth/register', userData);

      assert.strictEqual(response.statusCode, 400);
      assert.strictEqual(response.body.error, 'Username and password are required');
    });

    test('should reject duplicate username registration', async () => {
      const userData = { username: 'testuser', password: 'password123' };

      // Register first user
      await makeRequest('POST', '/auth/register', userData);

      // Try to register same username again
      const response = await makeRequest('POST', '/auth/register', userData);

      assert.strictEqual(response.statusCode, 409);
      assert.strictEqual(response.body.error, 'Username already exists');
    });
  });

  describe('User Login', () => {
    test('should login with valid credentials', async () => {
      // First register a user
      const userData = { username: 'testuser', password: 'password123' };
      await makeRequest('POST', '/auth/register', userData);

      // Then login
      const response = await makeRequest('POST', '/auth/login', userData);

      assert.strictEqual(response.statusCode, 200);
      assert.strictEqual(response.body.message, 'Login successful');
      assert.ok(response.body.token);
      assert.strictEqual(response.body.user.username, 'testuser');
      assert.ok(response.body.user.id);
    });

    test('should reject login with invalid username', async () => {
      const userData = { username: 'nonexistent', password: 'password123' };
      const response = await makeRequest('POST', '/auth/login', userData);

      assert.strictEqual(response.statusCode, 401);
      assert.strictEqual(response.body.error, 'Invalid credentials');
    });

    test('should reject login with invalid password', async () => {
      // First register a user
      const userData = { username: 'testuser', password: 'password123' };
      await makeRequest('POST', '/auth/register', userData);

      // Try to login with wrong password
      const loginData = { username: 'testuser', password: 'wrongpassword' };
      const response = await makeRequest('POST', '/auth/login', loginData);

      assert.strictEqual(response.statusCode, 401);
      assert.strictEqual(response.body.error, 'Invalid credentials');
    });

    test('should reject login with missing credentials', async () => {
      const userData = { username: 'testuser' };
      const response = await makeRequest('POST', '/auth/login', userData);

      assert.strictEqual(response.statusCode, 400);
      assert.strictEqual(response.body.error, 'Username and password are required');
    });
  });

  describe('Protected Routes', () => {
    beforeEach(async () => {
      // Register and login to get auth token
      const userData = { username: 'testuser', password: 'password123' };
      await makeRequest('POST', '/auth/register', userData);
      const loginResponse = await makeRequest('POST', '/auth/login', userData);
      authToken = loginResponse.body.token;
    });

    test('should access protected route with valid token', async () => {
      const taskData = { title: 'Test Task', description: 'Test Description' };
      const headers = { Authorization: `Bearer ${authToken}` };
      const response = await makeRequest('POST', '/tasks', taskData, headers);

      assert.strictEqual(response.statusCode, 201);
      assert.strictEqual(response.body.title, 'Test Task');
      assert.strictEqual(response.body.description, 'Test Description');
      assert.ok(response.body.userId);
    });

    test('should reject protected route without token', async () => {
      const taskData = { title: 'Test Task', description: 'Test Description' };
      const response = await makeRequest('POST', '/tasks', taskData);

      assert.strictEqual(response.statusCode, 401);
      assert.strictEqual(response.body.error, 'Access token required');
    });

    test('should reject protected route with invalid token', async () => {
      const taskData = { title: 'Test Task', description: 'Test Description' };
      const headers = { Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalidpayload.invalidsignature' };
      const response = await makeRequest('POST', '/tasks', taskData, headers);

      assert.strictEqual(response.statusCode, 403);
      assert.strictEqual(response.body.error, 'Invalid or expired token');
    });
  });

  describe('Existing Functionality', () => {
    test('should get tasks without authentication', async () => {
      const response = await makeRequest('GET', '/tasks');

      assert.strictEqual(response.statusCode, 200);
      assert.ok(Array.isArray(response.body));
    });
  });

  describe('Integration Flow', () => {
    test('should complete full auth flow: register → login → create task', async () => {
      // 1. Register user
      const userData = { username: 'integrationuser', password: 'testpass123' };
      const registerResponse = await makeRequest('POST', '/auth/register', userData);
      assert.strictEqual(registerResponse.statusCode, 201);

      // 2. Login user
      const loginResponse = await makeRequest('POST', '/auth/login', userData);
      assert.strictEqual(loginResponse.statusCode, 200);
      const token = loginResponse.body.token;

      // 3. Create task with auth token
      const taskData = { title: 'Integration Test Task', description: 'Full flow test' };
      const headers = { Authorization: `Bearer ${token}` };
      const taskResponse = await makeRequest('POST', '/tasks', taskData, headers);

      assert.strictEqual(taskResponse.statusCode, 201);
      assert.strictEqual(taskResponse.body.title, 'Integration Test Task');
      assert.ok(taskResponse.body.userId);

      // 4. Verify task appears in tasks list
      const tasksResponse = await makeRequest('GET', '/tasks');
      assert.strictEqual(tasksResponse.statusCode, 200);
      assert.strictEqual(tasksResponse.body.length, 1);
      assert.strictEqual(tasksResponse.body[0].title, 'Integration Test Task');
    });
  });
});


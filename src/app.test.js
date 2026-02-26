const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const app = require('./index.js');

let server;
let port;

async function request(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const jsonBody = body ? JSON.parse(body) : {};
          resolve({ status: res.statusCode, body: jsonBody });
        } catch (error) {
          resolve({ status: res.statusCode, body });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

beforeEach(() => {
  app.resetTasks(); // Reset tasks between tests
  return new Promise((resolve) => {
    server = app.listen(0, () => {
      port = server.address().port;
      resolve();
    });
  });
});

after(() => {
  if (server) {
    server.close();
  }
});

describe('Tasks API', () => {
  describe('Health Check', () => {
    it('should return ok status', async () => {
      const res = await request('GET', '/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, 'ok');
      assert.ok(res.body.timestamp);
    });
  });

  describe('GET /tasks', () => {
    it('should return empty array initially', async () => {
      const res = await request('GET', '/tasks');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body));
      assert.strictEqual(res.body.length, 0);
    });
  });

  describe('POST /tasks', () => {
    it('should create a new task with minimum data', async () => {
      const taskData = { title: 'Test Task' };
      const res = await request('POST', '/tasks', taskData);

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.title, 'Test Task');
      assert.strictEqual(res.body.description, '');
      assert.strictEqual(res.body.status, 'todo');
      assert.strictEqual(res.body.id, 1);
      assert.ok(res.body.createdAt);
    });

    it('should create a new task with all data', async () => {
      const taskData = {
        title: 'Complete Task',
        description: 'Task description',
        status: 'in-progress'
      };
      const res = await request('POST', '/tasks', taskData);

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.title, 'Complete Task');
      assert.strictEqual(res.body.description, 'Task description');
      assert.strictEqual(res.body.status, 'in-progress');
    });

    it('should trim whitespace from title and description', async () => {
      const taskData = {
        title: '  Trimmed Task  ',
        description: '  Trimmed description  '
      };
      const res = await request('POST', '/tasks', taskData);

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.title, 'Trimmed Task');
      assert.strictEqual(res.body.description, 'Trimmed description');
    });

    it('should return 400 if title is missing', async () => {
      const taskData = { description: 'No title' };
      const res = await request('POST', '/tasks', taskData);

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.error, 'Title is required');
    });

    it('should return 400 for invalid status', async () => {
      const taskData = { title: 'Test', status: 'invalid-status' };
      const res = await request('POST', '/tasks', taskData);

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes('Invalid status'));
    });
  });

  describe('GET /tasks/:id', () => {
    it('should return a specific task', async () => {
      // Create a task first
      await request('POST', '/tasks', { title: 'Find Me' });

      const res = await request('GET', '/tasks/1');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.title, 'Find Me');
      assert.strictEqual(res.body.id, 1);
    });

    it('should return 404 for non-existent task', async () => {
      const res = await request('GET', '/tasks/999');
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.error, 'Task not found');
    });

    it('should return 404 for invalid task id', async () => {
      const res = await request('GET', '/tasks/abc');
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.error, 'Task not found');
    });
  });

  describe('PUT /tasks/:id', () => {
    it('should update a task title', async () => {
      // Create a task first
      await request('POST', '/tasks', { title: 'Original Title' });

      const updateData = { title: 'Updated Title' };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.title, 'Updated Title');
      assert.ok(res.body.updatedAt);
    });

    it('should update task description', async () => {
      await request('POST', '/tasks', { title: 'Task' });

      const updateData = { description: 'New description' };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.description, 'New description');
    });

    it('should update task status', async () => {
      await request('POST', '/tasks', { title: 'Task' });

      const updateData = { status: 'done' };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, 'done');
    });

    it('should update multiple fields', async () => {
      await request('POST', '/tasks', { title: 'Original', description: 'Old desc' });

      const updateData = {
        title: 'New Title',
        description: 'New description',
        status: 'in-progress'
      };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.title, 'New Title');
      assert.strictEqual(res.body.description, 'New description');
      assert.strictEqual(res.body.status, 'in-progress');
    });

    it('should trim whitespace on updates', async () => {
      await request('POST', '/tasks', { title: 'Task' });

      const updateData = {
        title: '  Updated Title  ',
        description: '  Updated description  '
      };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.body.title, 'Updated Title');
      assert.strictEqual(res.body.description, 'Updated description');
    });

    it('should return 400 for empty title', async () => {
      await request('POST', '/tasks', { title: 'Task' });

      const updateData = { title: '' };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes('non-empty string'));
    });

    it('should return 400 for invalid status', async () => {
      await request('POST', '/tasks', { title: 'Task' });

      const updateData = { status: 'invalid' };
      const res = await request('PUT', '/tasks/1', updateData);

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes('Invalid status'));
    });

    it('should return 404 for non-existent task', async () => {
      const updateData = { title: 'Updated' };
      const res = await request('PUT', '/tasks/999', updateData);

      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.error, 'Task not found');
    });
  });

  describe('DELETE /tasks/:id', () => {
    it('should delete a task', async () => {
      // Create a task first
      await request('POST', '/tasks', { title: 'Delete Me' });

      const res = await request('DELETE', '/tasks/1');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.message, 'Task deleted successfully');
      assert.strictEqual(res.body.task.title, 'Delete Me');

      // Verify task is deleted
      const getRes = await request('GET', '/tasks/1');
      assert.strictEqual(getRes.status, 404);
    });

    it('should return 404 for non-existent task', async () => {
      const res = await request('DELETE', '/tasks/999');
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.error, 'Task not found');
    });

    it('should handle array index correctly after deletion', async () => {
      // Create multiple tasks
      await request('POST', '/tasks', { title: 'Task 1' });
      await request('POST', '/tasks', { title: 'Task 2' });
      await request('POST', '/tasks', { title: 'Task 3' });

      // Delete middle task
      await request('DELETE', '/tasks/2');

      // Check remaining tasks
      const listRes = await request('GET', '/tasks');
      assert.strictEqual(listRes.body.length, 2);
      assert.strictEqual(listRes.body[0].title, 'Task 1');
      assert.strictEqual(listRes.body[1].title, 'Task 3');
    });
  });

  describe('Integration tests', () => {
    it('should handle complete CRUD workflow', async () => {
      // Create
      const createRes = await request('POST', '/tasks', {
        title: 'Integration Task',
        description: 'Test CRUD operations'
      });
      assert.strictEqual(createRes.status, 201);
      const taskId = createRes.body.id;

      // Read
      const readRes = await request('GET', `/tasks/${taskId}`);
      assert.strictEqual(readRes.status, 200);
      assert.strictEqual(readRes.body.title, 'Integration Task');

      // Update
      const updateRes = await request('PUT', `/tasks/${taskId}`, {
        status: 'in-progress'
      });
      assert.strictEqual(updateRes.status, 200);
      assert.strictEqual(updateRes.body.status, 'in-progress');

      // Delete
      const deleteRes = await request('DELETE', `/tasks/${taskId}`);
      assert.strictEqual(deleteRes.status, 200);

      // Verify deletion
      const finalRes = await request('GET', `/tasks/${taskId}`);
      assert.strictEqual(finalRes.status, 404);
    });
  });
});
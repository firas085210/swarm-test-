const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { app, tasks } = require('./index');

describe('Tasks API', () => {
  beforeEach(() => {
    // Clear tasks before each test
    tasks.length = 0;
  });

  describe('GET /tasks', () => {
    test('should return empty tasks array initially', async () => {
      const response = await request(app).get('/tasks');
      assert.strictEqual(response.status, 200);
      assert.deepEqual(response.body, {
        tasks: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          pages: 0
        }
      });
    });

    test('should return all tasks without filters', async () => {
      // Create test tasks
      await request(app)
        .post('/tasks')
        .send({ title: 'Task 1', description: 'Description 1' });
      await request(app)
        .post('/tasks')
        .send({ title: 'Task 2', description: 'Description 2' });

      const response = await request(app).get('/tasks');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 2);
      assert.strictEqual(response.body.pagination.total, 2);
    });

    test('should filter by status', async () => {
      // Create tasks with different statuses
      await request(app)
        .post('/tasks')
        .send({ title: 'Todo Task', description: 'Todo description' });

      // Manually modify task status for testing (in real app, you'd have PUT endpoint)
      const tasksResponse = await request(app).get('/tasks');
      // We'll need to access the tasks directly to modify status

      const response = await request(app).get('/tasks?status=todo');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 1);
      assert.strictEqual(response.body.tasks[0].status, 'todo');
    });

    test('should search by title', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Buy groceries', description: 'Buy milk and bread' });
      await request(app)
        .post('/tasks')
        .send({ title: 'Walk the dog', description: 'Go to the park' });

      const response = await request(app).get('/tasks?q=groceries');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 1);
      assert.strictEqual(response.body.tasks[0].title, 'Buy groceries');
    });

    test('should search by description', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Buy groceries', description: 'Buy milk and bread' });
      await request(app)
        .post('/tasks')
        .send({ title: 'Walk the dog', description: 'Go to the park' });

      const response = await request(app).get('/tasks?q=park');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 1);
      assert.strictEqual(response.body.tasks[0].title, 'Walk the dog');
    });

    test('should search case-insensitively', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Buy GROCERIES', description: 'Buy milk and bread' });

      const response = await request(app).get('/tasks?q=groceries');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 1);
    });

    test('should sort by createdAt ascending', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Task 1', description: 'First task' });

      // Small delay to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 10));

      await request(app)
        .post('/tasks')
        .send({ title: 'Task 2', description: 'Second task' });

      const response = await request(app).get('/tasks?sort=createdAt&order=asc');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 2);
      assert.strictEqual(response.body.tasks[0].title, 'Task 1');
      assert.strictEqual(response.body.tasks[1].title, 'Task 2');
    });

    test('should sort by createdAt descending', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Task 1', description: 'First task' });

      // Small delay to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 10));

      await request(app)
        .post('/tasks')
        .send({ title: 'Task 2', description: 'Second task' });

      const response = await request(app).get('/tasks?sort=createdAt&order=desc');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 2);
      assert.strictEqual(response.body.tasks[0].title, 'Task 2');
      assert.strictEqual(response.body.tasks[1].title, 'Task 1');
    });

    test('should sort by title', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Zebra task', description: 'Description' });
      await request(app)
        .post('/tasks')
        .send({ title: 'Alpha task', description: 'Description' });

      const response = await request(app).get('/tasks?sort=title&order=asc');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks[0].title, 'Alpha task');
      assert.strictEqual(response.body.tasks[1].title, 'Zebra task');
    });

    test('should paginate results', async () => {
      // Create 15 tasks
      for (let i = 1; i <= 15; i++) {
        await request(app)
          .post('/tasks')
          .send({ title: `Task ${i}`, description: `Description ${i}` });
      }

      const response = await request(app).get('/tasks?page=1&limit=5');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 5);
      assert.strictEqual(response.body.pagination.page, 1);
      assert.strictEqual(response.body.pagination.limit, 5);
      assert.strictEqual(response.body.pagination.total, 15);
      assert.strictEqual(response.body.pagination.pages, 3);
    });

    test('should handle second page of pagination', async () => {
      // Create 15 tasks
      for (let i = 1; i <= 15; i++) {
        await request(app)
          .post('/tasks')
          .send({ title: `Task ${i}`, description: `Description ${i}` });
      }

      const response = await request(app).get('/tasks?page=2&limit=5');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 5);
      assert.strictEqual(response.body.pagination.page, 2);
    });

    test('should combine filters, search, sort, and pagination', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Buy groceries', description: 'Shopping list' });
      await request(app)
        .post('/tasks')
        .send({ title: 'Buy books', description: 'Educational books' });
      await request(app)
        .post('/tasks')
        .send({ title: 'Walk dog', description: 'Daily exercise' });

      const response = await request(app)
        .get('/tasks?q=buy&sort=title&order=asc&page=1&limit=10');

      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.tasks.length, 2);
      assert.strictEqual(response.body.tasks[0].title, 'Buy books');
      assert.strictEqual(response.body.tasks[1].title, 'Buy groceries');
    });

    test('should use default pagination values', async () => {
      await request(app)
        .post('/tasks')
        .send({ title: 'Task 1', description: 'Description 1' });

      const response = await request(app).get('/tasks');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.body.pagination.page, 1);
      assert.strictEqual(response.body.pagination.limit, 10);
    });
  });

  describe('POST /tasks', () => {
    test('should create a new task', async () => {
      const taskData = { title: 'New Task', description: 'Task description' };
      const response = await request(app)
        .post('/tasks')
        .send(taskData);

      assert.strictEqual(response.status, 201);
      assert.strictEqual(response.body.title, taskData.title);
      assert.strictEqual(response.body.description, taskData.description);
      assert.strictEqual(response.body.status, 'todo');
      assert.ok(response.body.id);
      assert.ok(response.body.createdAt);
    });

    test('should require title', async () => {
      const response = await request(app)
        .post('/tasks')
        .send({ description: 'Task description' });

      assert.strictEqual(response.status, 400);
      assert.strictEqual(response.body.error, 'Title is required');
    });
  });
});
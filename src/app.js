const express = require('express');
const { getRecentRequestLogs, requestLogger } = require('./requestLogger');

const app = express();

app.use(requestLogger);
app.use(express.json());

// In-memory store
const tasks = [];

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/logs', (req, res) => {
  res.json(getRecentRequestLogs(50));
});

app.get('/tasks', (req, res) => {
  res.json(tasks);
});

app.post('/tasks', (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });
  const task = { id: tasks.length + 1, title, description: description || '', status: 'todo', createdAt: new Date().toISOString() };
  tasks.push(task);
  res.status(201).json(task);
});

module.exports = app;

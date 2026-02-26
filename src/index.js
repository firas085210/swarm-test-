const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// In-memory store
const tasks = [];

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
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

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

module.exports = app;

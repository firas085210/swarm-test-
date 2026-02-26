const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// In-memory store
const tasks = [];

// Reset function for testing
const resetTasks = () => {
  tasks.length = 0;
};

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/tasks', (req, res) => {
  res.json(tasks);
});

// Validation helper
const VALID_STATUSES = ['todo', 'in-progress', 'done'];

const validateStatus = (status) => {
  return !status || VALID_STATUSES.includes(status);
};

const findTaskById = (id) => {
  return tasks.find(task => task.id === parseInt(id));
};

app.post('/tasks', (req, res) => {
  const { title, description, status = 'todo' } = req.body;

  // Validation
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }
  if (!validateStatus(status)) {
    return res.status(400).json({
      error: 'Invalid status. Must be one of: ' + VALID_STATUSES.join(', ')
    });
  }

  const task = {
    id: tasks.length + 1,
    title: title.trim(),
    description: (description || '').trim(),
    status,
    createdAt: new Date().toISOString()
  };
  tasks.push(task);
  res.status(201).json(task);
});

// GET /tasks/:id - Get single task
app.get('/tasks/:id', (req, res) => {
  const task = findTaskById(req.params.id);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }
  res.json(task);
});

// PUT /tasks/:id - Update task
app.put('/tasks/:id', (req, res) => {
  const task = findTaskById(req.params.id);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { title, description, status } = req.body;

  // Validation
  if (title !== undefined && (!title || typeof title !== 'string' || title.trim() === '')) {
    return res.status(400).json({ error: 'Title must be a non-empty string' });
  }
  if (status !== undefined && !validateStatus(status)) {
    return res.status(400).json({
      error: 'Invalid status. Must be one of: ' + VALID_STATUSES.join(', ')
    });
  }

  // Update task fields
  if (title !== undefined) task.title = title.trim();
  if (description !== undefined) task.description = description.trim();
  if (status !== undefined) task.status = status;
  task.updatedAt = new Date().toISOString();

  res.json(task);
});

// DELETE /tasks/:id - Delete task
app.delete('/tasks/:id', (req, res) => {
  const taskIndex = tasks.findIndex(task => task.id === parseInt(req.params.id));
  if (taskIndex === -1) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const deletedTask = tasks.splice(taskIndex, 1)[0];
  res.json({ message: 'Task deleted successfully', task: deletedTask });
});

// Only start server if this file is run directly
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;
module.exports.resetTasks = resetTasks;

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
  let filteredTasks = [...tasks];

  // Filter by status
  if (req.query.status) {
    filteredTasks = filteredTasks.filter(task => task.status === req.query.status);
  }

  // Search in title and description
  if (req.query.q) {
    const searchTerm = req.query.q.toLowerCase();
    filteredTasks = filteredTasks.filter(task =>
      task.title.toLowerCase().includes(searchTerm) ||
      task.description.toLowerCase().includes(searchTerm)
    );
  }

  // Sort tasks
  if (req.query.sort) {
    const sortField = req.query.sort;
    const sortOrder = req.query.order === 'desc' ? -1 : 1;

    filteredTasks.sort((a, b) => {
      if (sortField === 'createdAt') {
        return sortOrder * (new Date(a.createdAt) - new Date(b.createdAt));
      } else if (sortField === 'title') {
        return sortOrder * a.title.localeCompare(b.title);
      } else if (sortField === 'status') {
        return sortOrder * a.status.localeCompare(b.status);
      }
      return 0;
    });
  }

  // Pagination
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;

  const paginatedTasks = filteredTasks.slice(startIndex, endIndex);

  // Return paginated results with metadata
  res.json({
    tasks: paginatedTasks,
    pagination: {
      page,
      limit,
      total: filteredTasks.length,
      pages: Math.ceil(filteredTasks.length / limit)
    }
  });
});

app.post('/tasks', (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });
  const task = { id: tasks.length + 1, title, description: description || '', status: 'todo', createdAt: new Date().toISOString() };
  tasks.push(task);
  res.status(201).json(task);
});

// Only start the server if this file is run directly (not imported by tests)
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = { app, tasks };

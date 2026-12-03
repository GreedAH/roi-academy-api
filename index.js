require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectToDatabase = require('./helpers/connectToDatabase');
const logger = require('./middlewares/logger');
const rateLimiter = require('./middlewares/rateLimiter');
const sanitize = require('./middlewares/sanitize');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.use(cors()); // open to every origin
app.use(logger);
app.use(rateLimiter);
app.use(express.json());
app.use(sanitize);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectToDatabase()
  .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });

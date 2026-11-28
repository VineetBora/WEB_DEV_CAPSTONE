import './config.js'; // must stay first: loads .env before anything reads it
import http from 'http';
import mongoose from 'mongoose';
import app from './app.js';
import { initSocket } from './socket.js';

const port = Number(process.env.PORT) || 5000;

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
} catch (err) {
  console.error(`Could not connect to MongoDB at ${process.env.MONGODB_URI}\n${err.message}`);
  process.exit(1);
}

const server = http.createServer(app);
initSocket(server);

server.listen(port, () => {
  console.log(`CanteenQ API running on http://localhost:${port}`);
});

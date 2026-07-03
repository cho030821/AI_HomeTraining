/**
 * Smart Fitness Coach - Express & Socket.io Server
 * Port: 8001
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { initDb } = require('./db');

const app = express();
const server = http.createServer(app);

// JSON parsing middleware for POST requests
app.use(express.json());

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins for development and testing
    methods: ["GET", "POST"]
  }
});

const PORT = 8001;

// Import & Initialize HTTP Routes
const initRoutes = require('./routes');
initRoutes(app, io);

// Import & Initialize Socket.io Event Handlers
const initSockets = require('./socket');
initSockets(io);

// Initialize DB and Start the server
initDb().then(() => {
  server.listen(PORT, () => {
    console.log(`==================================================`);
    console.log(` Express & Socket.io Server listening on port ${PORT}`);
    console.log(` Web App Simulator ready: http://localhost:${PORT}`);
    console.log(` Waiting for Raspberry Pi connections...`);
    console.log(`==================================================`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
});

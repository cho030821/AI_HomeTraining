import { io } from 'socket.io-client';

let socket = null;

export const initSocket = (ip) => {
  if (socket) {
    socket.disconnect();
  }
  
  const serverUrl = ip.startsWith('http') ? ip : `http://${ip}`;
  socket = io(serverUrl, {
    autoConnect: true,
    extraHeaders: {
      "ngrok-skip-browser-warning": "true"
    }
  });

  socket.on('connect', () => {
    console.log('Connected to backend socket at', serverUrl);
  });

  socket.on('disconnect', () => {
    console.log('Disconnected from backend socket');
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
  });

  return socket;
};

export const getSocket = () => {
  return socket;
};

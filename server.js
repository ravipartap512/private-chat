const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));

const users = {}; // socket.id -> { username, isVip, socketId }

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Register user with unique username and check VIP passcode
  socket.on('register', ({ username, passcode }, callback) => {
    const trimmedName = username.trim();
    const isNameTaken = Object.values(users).some(u => u.username.toLowerCase() === trimmedName.toLowerCase());

    if (isNameTaken) {
      return callback({ success: false, message: 'Username is already taken! Choose another.' });
    }

    const isVip = (passcode === '3305');
    users[socket.id] = { username: trimmedName, isVip, socketId: socket.id };

    callback({ success: true, isVip });
    io.emit('update_user_list', Object.values(users));
  });

  // Search users
  socket.on('search_users', (query, callback) => {
    const results = Object.values(users).filter(u => 
      u.socketId !== socket.id && u.username.toLowerCase().includes(query.toLowerCase())
    );
    callback(results);
  });

  // Send chat request
  socket.on('send_chat_request', ({ targetSocketId }) => {
    io.to(targetSocketId).emit('incoming_chat_request', {
      fromSocketId: socket.id,
      fromUsername: users[socket.id]?.username,
      isVip: users[socket.id]?.isVip
    });
  });

  // Accept chat request and create private room
  socket.on('accept_chat_request', ({ targetSocketId }) => {
    const roomName = room_${Math.min(socket.id, targetSocketId)}_${Math.max(socket.id, targetSocketId)};
    socket.join(roomName);
    
    const targetSocket = io.sockets.sockets.get(targetSocketId);
    if (targetSocket) {
      targetSocket.join(roomName);
    }

    io.to(roomName).emit('chat_room_ready', { roomName });
  });

  // E2EE & WebRTC Signaling within the private room
  socket.on('share_public_key', (data) => {
    socket.to(data.roomName).emit('receive_public_key', data.pubKey);
  });

  socket.on('send_encrypted_message', (data) => {
    socket.to(data.roomName).emit('receive_encrypted_message', data);
  });

  socket.on('offer', (data) => { socket.to(data.roomName).emit('offer', data.offer); });
  socket.on('answer', (data) => { socket.to(data.roomName).emit('answer', data.answer); });
  socket.on('ice-candidate', (data) => { socket.to(data.roomName).emit('ice-candidate', data.candidate); });

  socket.on('disconnect', () => {
    delete users[socket.id];
    io.emit('update_user_list', Object.values(users));
    console.log('A user disconnected');
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(Server is running on port ${PORT});
});
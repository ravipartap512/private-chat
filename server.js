const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Keep track of the public key on the server so late-comers don't miss it
let storedPublicKey = null;

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

io.on('connection', (socket) => {
  // WebRTC Signaling Events for Calling
  socket.on('offer', (offer) => {
    socket.broadcast.emit('offer', offer);
  });

  socket.on('answer', (answer) => {
    socket.broadcast.emit('answer', answer);
  });

  socket.on('ice-candidate', (candidate) => {
    socket.broadcast.emit('ice-candidate', candidate);
  });
  console.log('A user connected!');

  // If the other person already shared their key, send it to this new tab immediately
  if (storedPublicKey) {
    socket.emit('receive_public_key', storedPublicKey);
  }

  // When a tab shares its public key, save it and broadcast to others
  socket.on('share_public_key', (publicKeyJWK) => {
    storedPublicKey = publicKeyJWK;
    socket.broadcast.emit('receive_public_key', publicKeyJWK);
  });

  // Route the encrypted messages blindly
  socket.on('send_encrypted_message', (messageData) => {
    socket.broadcast.emit('receive_encrypted_message', messageData);
  });

  socket.on('disconnect', () => {
    console.log('A user disconnected');
  });
});

// Use Render's dynamic port if available, otherwise use 3000 locally
const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
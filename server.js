const http = require('http');
const { Server } = require('socket.io');

const server = http.createServer();

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  socket.on('register', ({ userId }) => {
    if (userId) {
      socket.join(userId);
    }
  });

  socket.on('friend-connected', (payload) => {
    const { fromId, toId } = payload || {};
    if (!fromId || !toId) return;

    io.to(fromId).emit('friend-connected', payload);
    io.to(toId).emit('friend-connected', payload);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Socket server listening on port ${PORT}`);
});



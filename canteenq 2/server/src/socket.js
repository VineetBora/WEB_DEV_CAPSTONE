import { Server } from 'socket.io';
import User from './models/User.js';
import { verifyAccessToken } from './utils/tokens.js';

let io = null;

// Rooms:
//   user:<id>  every socket of one person, so a student hears about their own orders only
//   staff      staff and admin sockets, so they hear about every order
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: process.env.CLIENT_ORIGIN ? { origin: process.env.CLIENT_ORIGIN } : undefined,
  });

  io.use(async (socket, next) => {
    try {
      const payload = verifyAccessToken(socket.handshake.auth?.token);
      const user = await User.findById(payload.sub);
      if (!user) return next(new Error('unauthorized'));
      socket.data.userId = String(user._id);
      socket.data.role = user.role;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
    if (socket.data.role === 'staff' || socket.data.role === 'admin') socket.join('staff');
  });

  return io;
}

// Staff get the new order. Everyone is told the slot counts changed.
export function broadcastNewOrder(order) {
  io?.to('staff').emit('order:new', order);
  io?.emit('slots:changed');
}

// The owner and the staff both get the update. Chaining .to() sends it once per socket
// even if the owner is also staff.
export function broadcastOrderUpdate(order) {
  io?.to('staff').to(`user:${order.user.id}`).emit('order:updated', order);
}

export function broadcastMenuChange() {
  io?.emit('menu:changed');
}

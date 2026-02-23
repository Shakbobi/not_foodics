import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AuthPayload } from '../middleware/auth';

export function setupSocket(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: config.clientOrigin,
      credentials: true,
    },
  });

  // Auth middleware for socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth.token as string;
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, config.jwtSecret) as AuthPayload;
      socket.data.user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthPayload;
    console.log(`Socket connected: ${user.email} (${user.role})`);

    // Join branch room for targeted broadcasts
    if (user.branchId) {
      socket.join(`branch:${user.branchId}`);
    }

    socket.on('order:join_branch', (branchId: string) => {
      socket.join(`branch:${branchId}`);
    });

    socket.on('order:update_item_status', (payload: { orderId: string; itemId: string; status: string }) => {
      io.to(`branch:${user.branchId}`).emit('order:item_ready', {
        orderId: payload.orderId,
        itemId: payload.itemId,
      });
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${user.email}`);
    });
  });

  return io;
}

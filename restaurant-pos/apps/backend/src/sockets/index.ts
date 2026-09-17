import { Server, Socket } from 'socket.io';
import { logger } from '../utils/logger';

export const setupSocketIO = (io: Server): void => {
  io.on('connection', (socket: Socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    socket.on('join-branch', (branchId: string) => {
      socket.join(`branch:${branchId}`);
      logger.info(`Socket ${socket.id} joined branch:${branchId}`);
    });

    socket.on('join-kitchen', (branchId: string) => {
      socket.join(`kitchen:${branchId}`);
      logger.info(`Socket ${socket.id} joined kitchen:${branchId}`);
    });

    socket.on('leave-branch', (branchId: string) => {
      socket.leave(`branch:${branchId}`);
    });

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });
};

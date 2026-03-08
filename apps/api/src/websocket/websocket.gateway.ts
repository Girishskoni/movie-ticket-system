import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { RedisService } from '../common/redis/redis.service';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/seats',
})
export class WebsocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger('WebsocketGateway');
  private activeRooms: Map<string, Set<string>> = new Map();

  constructor(private redis: RedisService) {}

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    
    // Leave all rooms
    this.activeRooms.forEach((clients, room) => {
      if (clients.has(client.id)) {
        client.leave(room);
        clients.delete(client.id);
      }
    });
  }

  @SubscribeMessage('joinShowtime')
  handleJoinShowtime(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { showtimeId: string },
  ) {
    const { showtimeId } = data;
    const room = `showtime:${showtimeId}`;
    
    client.join(room);
    
    if (!this.activeRooms.has(room)) {
      this.activeRooms.set(room, new Set());
    }
    this.activeRooms.get(room)?.add(client.id);

    this.logger.log(`Client ${client.id} joined room ${room}`);
    
    return { event: 'joined', room };
  }

  @SubscribeMessage('leaveShowtime')
  handleLeaveShowtime(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { showtimeId: string },
  ) {
    const { showtimeId } = data;
    const room = `showtime:${showtimeId}`;
    
    client.leave(room);
    this.activeRooms.get(room)?.delete(client.id);

    this.logger.log(`Client ${client.id} left room ${room}`);
    
    return { event: 'left', room };
  }

  @SubscribeMessage('seatSelected')
  async handleSeatSelected(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { showtimeId: string; seatId: string; userId: string },
  ) {
    const { showtimeId, seatId, userId } = data;
    const room = `showtime:${showtimeId}`;

    // Lock seat in Redis
    const locked = await this.redis.lockSeat(showtimeId, seatId, userId, 300);
    
    if (locked) {
      // Notify all clients in the room
      this.server.to(room).emit('seatUpdate', {
        seatId,
        status: 'SELECTED',
        selectedBy: userId,
      });
      
      return { success: true, seatId };
    }
    
    return { success: false, seatId, message: 'Seat already selected' };
  }

  @SubscribeMessage('seatDeselected')
  async handleSeatDeselected(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { showtimeId: string; seatId: string; userId: string },
  ) {
    const { showtimeId, seatId, userId } = data;
    const room = `showtime:${showtimeId}`;

    // Unlock seat in Redis
    const unlocked = await this.redis.unlockSeat(showtimeId, seatId, userId);
    
    if (unlocked) {
      // Notify all clients in the room
      this.server.to(room).emit('seatUpdate', {
        seatId,
        status: 'AVAILABLE',
      });
      
      return { success: true, seatId };
    }
    
    return { success: false, seatId };
  }

  // Method to broadcast seat updates from other parts of the application
  broadcastSeatUpdate(showtimeId: string, seatId: string, status: string, selectedBy?: string) {
    const room = `showtime:${showtimeId}`;
    
    this.server.to(room).emit('seatUpdate', {
      seatId,
      status,
      selectedBy,
    });
  }

  // Method to broadcast booking confirmation
  broadcastBookingConfirmed(showtimeId: string, seatIds: string[]) {
    const room = `showtime:${showtimeId}`;
    
    this.server.to(room).emit('seatsBooked', {
      seatIds,
    });
  }
}

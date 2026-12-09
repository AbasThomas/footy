import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ChatService, roomName, type ChatUser } from './chat.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

interface SocketData {
  user?: ChatUser;
  fixtureRef?: string;
}

@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private chat: ChatService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  private authenticate(socket: Socket): ChatUser | null {
    const token =
      (socket.handshake.auth?.token as string | undefined) ??
      (socket.handshake.headers?.authorization?.replace('Bearer ', '') as
        | string
        | undefined);
    if (token) {
      try {
        const payload = this.jwt.verify<{ sub: string; email: string; role: string }>(
          token,
          { secret: this.config.get<string>('AUTH_SECRET') ?? 'dev-secret' },
        );
        return {
          userId: payload.sub,
          username: payload.email.split('@')[0],
          role: payload.role,
        };
      } catch {
        /* invalid token -> guest */
      }
    }
    return null;
  }

  async handleConnection(socket: Socket) {
    const data = socket.data as SocketData;
    data.user = this.authenticate(socket) ?? undefined;
    this.logger.debug(`Client connected: ${socket.id}`);
  }

  handleDisconnect(socket: Socket) {
    this.logger.debug(`Client disconnected: ${socket.id}`);
  }

  @SubscribeMessage('join')
  async join(
    @ConnectedSocket() socket: Socket,
    @MessageBody() fixtureRef: string,
  ) {
    const room = roomName(fixtureRef);
    socket.data.fixtureRef = fixtureRef;
    await socket.join(room);

    const state = await this.chat.getRoomState(fixtureRef);
    if (!state) {
      socket.emit('error', { message: 'Match not found' });
      return;
    }
    const history = await this.chat.history(state.id);
    socket.emit('history', { roomId: state.id, messages: history, state });
    this.broadcastCount(room);
  }

  @SubscribeMessage('message')
  async message(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: { body: string; replyToId?: string },
  ) {
    const data = socket.data as SocketData;
    if (!data.fixtureRef) return;
    const room = roomName(data.fixtureRef);

    const state = await this.chat.getRoomState(data.fixtureRef);
    if (!state) return;
    if (state.locked && data.user?.role !== 'ADMIN' && data.user?.role !== 'MODERATOR') {
      socket.emit('error', { message: 'Chat is locked' });
      return;
    }

    const senderKey = data.user?.userId ?? socket.id;
    const limit = state.slowModeSeconds > 0 ? 1 : 5;
    if (!this.chat.checkRateLimit(senderKey, limit, state.slowModeSeconds * 1000 || 10_000)) {
      socket.emit('error', { message: 'Slow down — rate limited' });
      return;
    }

    const user: ChatUser = data.user ?? {
      username: `Guest-${socket.id.slice(0, 4)}`,
    };

    const saved = await this.chat.sendMessage(
      state.id,
      user,
      payload.body,
      payload.replyToId,
    );
    if (!saved || 'error' in saved) {
      socket.emit('error', { message: (saved as { error: string })?.error ?? 'Failed to send' });
      return;
    }
    this.server.to(room).emit('message', saved);
  }

  @SubscribeMessage('reaction')
  async reaction(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: { emoji: string },
  ) {
    const data = socket.data as SocketData;
    if (!data.fixtureRef || !data.user?.userId) return;
    // Match-event style reactions broadcast to the room.
    this.server.to(roomName(data.fixtureRef)).emit('reaction', {
      emoji: payload.emoji,
      username: data.user.username,
      userId: data.user.userId,
      at: new Date().toISOString(),
    });
  }

  @SubscribeMessage('typing')
  typing(@ConnectedSocket() socket: Socket) {
    const data = socket.data as SocketData;
    if (!data.fixtureRef) return;
    socket.to(roomName(data.fixtureRef)).emit('typing', {
      username: data.user?.username ?? 'Someone',
    });
  }

  private broadcastCount(room: string) {
    const sockets = this.server.sockets.adapter.rooms.get(room);
    this.server.to(room).emit('count', { online: sockets?.size ?? 0 });
  }
}

import type { SSEStreamingApi } from "hono/streaming";
import type { SSEEvent } from "@fillthepot/shared";

interface SSEConnection {
  stream: SSEStreamingApi;
  connectedAt: Date;
}

class SSEService {
  private connections = new Map<string, Set<SSEConnection>>();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  addConnection(userId: string, stream: SSEStreamingApi): SSEConnection {
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    const conn: SSEConnection = { stream, connectedAt: new Date() };
    this.connections.get(userId)!.add(conn);

    if (!this.heartbeatInterval) {
      this.startHeartbeat();
    }
    return conn;
  }

  removeConnection(userId: string, conn: SSEConnection): void {
    const userConns = this.connections.get(userId);
    if (userConns) {
      userConns.delete(conn);
      if (userConns.size === 0) {
        this.connections.delete(userId);
      }
    }
  }

  async broadcast(userId: string, event: SSEEvent): Promise<void> {
    const userConns = this.connections.get(userId);
    if (!userConns || userConns.size === 0) return;

    const dead: SSEConnection[] = [];
    for (const conn of userConns) {
      try {
        await conn.stream.writeSSE({
          event: event.type,
          data: JSON.stringify(event.data),
        });
      } catch {
        dead.push(conn);
      }
    }
    for (const conn of dead) {
      this.removeConnection(userId, conn);
    }
  }

  startHeartbeat(): void {
    this.heartbeatInterval = setInterval(async () => {
      for (const [userId] of this.connections) {
        await this.broadcast(userId, { type: "heartbeat", data: { t: Date.now() } });
      }
    }, 30_000);
  }

  stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  getConnectionCount(): number {
    let total = 0;
    for (const [, conns] of this.connections) {
      total += conns.size;
    }
    return total;
  }
}

export const sseService = new SSEService();

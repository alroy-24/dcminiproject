# DistChat — Distributed Real-Time Chat Application
### Project Report

---

## 1. Project Overview

DistChat is a distributed, real-time chat application built to demonstrate core distributed computing concepts in a working, production-style system. The application supports multi-user chat rooms, real-time messaging via WebSockets, message persistence, horizontal scaling, and fault tolerance — all running inside Docker containers orchestrated via Docker Compose.

The project integrates five major distributed systems technologies:

| Technology | Role |
|---|---|
| Apache Kafka | Distributed message streaming and event bus |
| Apache ZooKeeper | Kafka cluster coordination and broker management |
| Redis | Distributed state sharing and Socket.io pub/sub adapter |
| MongoDB | Persistent message and user storage |
| Nginx | Load balancing and reverse proxy |

---

## 2. System Architecture

```
Browser (React + Vite)  :3000
         │
         ▼
  [Nginx :80]  ──  ip_hash load balancer
    ├── [chat-server-1 :3001]  ──┐
    └── [chat-server-2 :3001]  ──┤
                                 │
                      [Redis :6379]  ◄── Socket.io Shared Adapter
                                 │
             ┌───────────────────┤
             ▼                   ▼
      [Kafka Cluster]       [MongoDB :27017]
      ├── kafka1 :9092       Message Persistence
      └── kafka2 :9093
      [ZooKeeper :2181]
```

### Component Descriptions

- **Frontend (React)**: Single-page application built with React 18 and Vite. Connects to the backend via Socket.io WebSocket. Displays live chat, online users, typing indicators, emoji reactions, and a real-time Kafka event stream dashboard.
- **Nginx**: Reverse proxy and load balancer. Uses `ip_hash` strategy to ensure WebSocket connections from the same client always route to the same backend server (sticky sessions). Configured with health checks and failover (`max_fails=3`, `fail_timeout=30s`).
- **chat-server-1 / chat-server-2**: Two identical Node.js/Express/Socket.io servers. Each server independently produces Kafka messages and consumes from Kafka topics. Shared state is synchronized via the Redis adapter.
- **Redis**: Acts as the Socket.io distributed adapter. Events emitted on server-1 are automatically broadcast to all clients connected to server-2, enabling seamless cross-server communication.
- **Apache Kafka**: Receives all chat messages and user events as a durable, ordered event log. Configured with 2 brokers and replication factor 2 for fault tolerance.
- **ZooKeeper**: Manages Kafka broker registration, topic configuration, leader election, and consumer group coordination.
- **MongoDB**: Stores all messages and user accounts persistently. Messages are indexed by room and timestamp, enabling fast history retrieval on page load.

---

## 3. Technology Stack

### Backend
| Package | Version | Purpose |
|---|---|---|
| Node.js | LTS | Runtime |
| Express | ^4.18.2 | HTTP REST API |
| Socket.io | ^4.6.2 | WebSocket real-time transport |
| KafkaJS | ^2.2.4 | Kafka producer/consumer client |
| Mongoose | ^7.5.0 | MongoDB ODM |
| Redis | ^4.6.8 | Redis client |
| @socket.io/redis-adapter | ^8.2.1 | Distributed Socket.io adapter |
| jsonwebtoken | ^9.0.2 | JWT authentication |
| bcryptjs | ^2.4.3 | Password hashing |

### Frontend
| Package | Version | Purpose |
|---|---|---|
| React | ^18.2.0 | UI framework |
| Vite | ^4.4.9 | Build tool and dev server |
| Socket.io-client | ^4.6.2 | WebSocket client |
| Axios | ^1.5.0 | HTTP requests |

### Infrastructure
| Service | Image | Port |
|---|---|---|
| ZooKeeper | confluentinc/cp-zookeeper:7.4.0 | 2181 |
| Kafka Broker 1 | confluentinc/cp-kafka:7.4.0 | 9092 |
| Kafka Broker 2 | confluentinc/cp-kafka:7.4.0 | 9093 |
| Kafka UI | provectuslabs/kafka-ui:latest | 8080 |
| Redis | redis:7-alpine | 6379 |
| MongoDB | mongo:6 | 27017 |
| Nginx | nginx:alpine | 80 |
| Frontend | Custom (Node/Vite) | 3000 |

---

## 4. Distributed Computing Concepts Implemented

### 4.1 Apache Kafka — Message Streaming

Kafka is the central event bus of the application. Every chat message and user event is published to Kafka as an immutable, ordered log entry.

**Topics created at startup:**

| Topic | Partitions | Replication Factor | Purpose |
|---|---|---|---|
| `chat-messages` | 3 | 2 | All chat messages |
| `user-events` | 2 | 2 | Join/leave/disconnect events |
| `notifications` | 1 | 2 | System notifications |

**Message partitioning**: Messages are partitioned by room name using a hash function:
```js
partition = hashRoom(roomName) % 3
```
This guarantees that all messages in the same room always land in the same partition, preserving strict message ordering per room — a fundamental Kafka guarantee.

Each message in the UI displays its Kafka partition (`p0`, `p1`, `p2`) so the partitioning behavior is directly observable.

---

### 4.2 Apache ZooKeeper — Cluster Coordination

ZooKeeper manages the Kafka cluster lifecycle:
- **Broker registration**: Each Kafka broker registers itself with ZooKeeper on startup.
- **Leader election**: ZooKeeper elects partition leaders among brokers.
- **Consumer group coordination**: Tracks which consumer has been assigned which partition.
- **Topic metadata**: Stores configuration for all topics.

When a Kafka broker fails, ZooKeeper detects the loss via session timeout and triggers leader re-election for affected partitions, restoring availability automatically.

---

### 4.3 Redis — Distributed State and Pub/Sub

Redis serves two roles:

1. **Socket.io Distributed Adapter**: When a message is emitted on chat-server-1 to a room, Redis broadcasts that event to chat-server-2, which then forwards it to all its connected clients in that room. Without this, users on different servers could never communicate.

2. **Online user state**: The `connectedUsers` map on each server is synced across instances via Socket.io events over Redis, so the online users panel shows a consistent view.

```
User A (server-1) sends message
  → server-1 emits to Redis
    → Redis pub/sub → server-2 receives
      → server-2 delivers to User B
```

---

### 4.4 Horizontal Scaling — Multiple Server Instances

Two identical backend servers (`chat-server-1`, `chat-server-2`) run in parallel, each on port 3001. Nginx distributes incoming connections between them using `ip_hash` — a strategy that hashes the client IP to always route the same client to the same server. This is essential for WebSocket connections, which require session persistence.

The online users panel in the UI shows which server (`s1` or `s2`) each user is connected to, making horizontal scaling directly visible.

---

### 4.5 Fault Tolerance

**Kafka broker failure:**
- Replication factor 2 means every partition's data exists on both `kafka1` and `kafka2`.
- If `kafka2` is stopped, ZooKeeper detects the failure, promotes replicas on `kafka1` as new leaders, and messaging continues without data loss.
- When `kafka2` restarts, it rejoins the cluster and syncs its replicas.

**Chat server failure:**
- Nginx is configured with `max_fails=3 fail_timeout=30s` per upstream server.
- If `chat-server-2` becomes unresponsive, Nginx automatically routes all traffic to `chat-server-1`.
- Users may experience a brief reconnection but no data is lost (messages are persisted in MongoDB and Kafka).

---

### 4.6 Consumer Groups — Multiple Independent Consumers

Two separate Kafka consumer groups run on each server:

| Consumer Group | Subscribes To | Purpose |
|---|---|---|
| `analytics-consumer-group` | `chat-messages`, `user-events` | Real-time metrics, live Kafka activity stream displayed in UI |
| `notification-consumer-group` | `notifications` | System notifications |

Each group independently reads the same Kafka topics at its own pace, without interfering with the other. This demonstrates Kafka's ability to fan out a single event stream to multiple independent consumers — a key advantage over traditional message queues.

---

### 4.7 Message Persistence — MongoDB

Every chat message is saved to MongoDB before being broadcast over WebSocket, ensuring durability. The `Message` schema stores:
- `content` — message text (max 2000 characters)
- `room` — chat room identifier
- `sender` — reference to User document
- `type` — `text`, `system`, or `image`
- `reactions` — emoji reactions with user attribution
- `serverId` — which backend server processed it
- `kafkaPartition` — Kafka partition the message was assigned to
- `timestamp` — creation time (indexed)

On room join, the server fetches the last 60 messages from MongoDB and sends them to the client as message history. A page refresh loads full history instantly.

---

### 4.8 JWT Authentication

Users register and log in via REST API (`/api/auth`). The server returns a JWT token signed with a shared secret. All Socket.io connections are authenticated via this token in the handshake middleware — unauthenticated connections are rejected before any events can be processed.

---

## 5. Data Flow — Sending a Message

```
1. User types message in React UI
2. Frontend emits `send-message` via Socket.io WebSocket
3. Nginx routes to chat-server-1 or chat-server-2 (ip_hash)
4. Server saves message to MongoDB (durability)
5. Server emits `new-message` to Socket.io room
   └─ Redis adapter broadcasts to all servers
      └─ All connected clients in room receive message
6. Server publishes to Kafka topic `chat-messages` (partition by room hash)
7. Analytics consumer group receives Kafka event
   └─ Emits `kafka-activity` via Socket.io → UI Kafka dashboard updates
8. UI displays message with Kafka partition badge (p0/p1/p2)
```

---

## 6. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/messages/:room` | Fetch message history for a room |
| GET | `/health` | Server health status (serverId, uptime, connected clients) |
| GET | `/api/metrics` | Kafka metrics, topic metadata, consumer groups |

---

## 7. Socket.io Events

| Event (Client → Server) | Description |
|---|---|
| `join-room` | Join a chat room, receive message history |
| `leave-room` | Leave a chat room |
| `send-message` | Send a chat message |
| `typing` | Broadcast typing indicator |
| `react-to-message` | Toggle emoji reaction on a message |

| Event (Server → Client) | Description |
|---|---|
| `new-message` | Broadcast new chat message to room |
| `message-history` | Send last 60 messages on room join |
| `online-users` | Updated list of online users |
| `typing-indicator` | Show/hide typing indicator |
| `room-event` | User join/leave notification |
| `kafka-activity` | Live Kafka event for dashboard |
| `kafka-metrics-update` | Updated produced/consumed counts |
| `message-reaction-update` | Updated reactions for a message |

---

## 8. Project Structure

```
dcmini/
├── docker-compose.yml          # All services definition
├── start.sh                    # One-command startup script
├── stop.sh                     # Shutdown script
├── DEMO_GUIDE.md               # Demo instructions
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── server.js           # Main server (Express + Socket.io)
│       ├── kafka/
│       │   ├── producer.js     # Kafka producer + topic management
│       │   └── consumer.js     # Kafka consumer groups
│       ├── models/
│       │   ├── Message.js      # MongoDB Message schema
│       │   └── User.js         # MongoDB User schema
│       ├── routes/
│       │   ├── auth.js         # Register / Login routes
│       │   └── messages.js     # Message history route
│       └── middleware/         # Auth middleware
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── App.jsx             # Root component
│       ├── main.jsx            # Entry point
│       ├── components/         # Chat UI components
│       └── contexts/           # React context providers
└── nginx/
    └── nginx.conf              # Load balancer configuration
```

---

## 9. How to Run

**Prerequisites:** Docker Desktop must be installed and running.

```bash
# Start all services
cd dcmini
bash start.sh

# Or manually
docker compose up --build -d

# Check status
docker compose ps

# View logs
docker compose logs -f

# Stop all services
docker compose down
```

**Access Points:**

| Service | URL |
|---|---|
| Chat Application | http://localhost:3000 |
| Kafka UI (monitoring) | http://localhost:8080 |
| Nginx Health Check | http://localhost/health |

---

## 10. Fault Tolerance Demo Commands

```bash
# Simulate Kafka broker failure (messages continue flowing)
docker stop kafka2
docker start kafka2

# Simulate chat server failure (Nginx auto-reroutes)
docker stop chat-server-2
docker start chat-server-2

# Access MongoDB directly
docker exec -it mongodb mongosh chatapp

# Access Redis CLI
docker exec -it redis redis-cli
```

---

## 11. Key Distributed Systems Concepts Summary

| Concept | Implementation in DistChat |
|---|---|
| Message Broker | Apache Kafka — 2 brokers, 3 partitions, replication factor 2 |
| Cluster Coordination | Apache ZooKeeper — broker registry, leader election |
| Distributed Cache / Pub-Sub | Redis — Socket.io adapter for cross-server events |
| Persistent Storage | MongoDB — messages and users with indexed queries |
| Load Balancing | Nginx — ip_hash sticky sessions for WebSocket |
| Horizontal Scaling | 2 identical Node.js server instances |
| Fault Tolerance | Kafka replication + Nginx failover |
| Real-time Transport | WebSocket via Socket.io |
| Message Ordering | Kafka partitioning keyed by room name hash |
| Consumer Patterns | Two independent consumer groups on the same topics |
| Authentication | JWT tokens verified on every Socket.io connection |

---

*Report prepared for DC Mini Project — DistChat v1.0*

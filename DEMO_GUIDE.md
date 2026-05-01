# DistChat — Distributed Computing Demo Guide

## Architecture Overview

```
Browser (React)
     │
     ▼
[Nginx :80] ── ip_hash load balancer
  ├── [chat-server-1 :3001]  ──┐
  └── [chat-server-2 :3001]  ──┤
                               │
                    [Redis :6379] ◄── Socket.io shared adapter
                               │
           ┌────────────────────┤
           ▼                    ▼
    [Kafka Cluster]       [MongoDB :27017]
    ├── kafka1 :9092       message persistence
    └── kafka2 :9093
    ZooKeeper :2181
```

## How to Start

```bash
# Windows (Docker Desktop must be running)
docker compose up --build -d

# Or run the start script (Git Bash / WSL):
bash start.sh
```

## URLs

| Service       | URL                           |
|---------------|-------------------------------|
| Chat App      | http://localhost:3000         |
| Kafka UI      | http://localhost:8080         |
| Nginx Health  | http://localhost/health       |

## Key Distributed Computing Concepts to Demonstrate

### 1. Apache Kafka — Message Streaming
- Open Kafka UI (localhost:8080) → Topics
- Show `chat-messages` topic with **3 partitions** and **replication factor 2**
- Show `user-events` and `notifications` topics
- Send a chat message → watch the offset increment in Kafka UI
- **In the chat app**: Right panel shows live Kafka event stream with topic/partition/offset

### 2. ZooKeeper — Coordination & Leader Election
- In Kafka UI → Brokers section → shows ZooKeeper managing broker registration
- ZooKeeper handles: broker discovery, topic config, consumer group coordination
- Shown in Kafka Dashboard panel under "🐘 ZooKeeper"

### 3. Message Partitioning (Key Distribution)
- Messages are partitioned by room name hash → same room always → same partition
- This guarantees **message ordering per room** (Kafka guarantee)
- Each message shows `p0/p1/p2` badge in chat UI (its Kafka partition)

### 4. Consumer Groups (Competing Consumers)
- **analytics-consumer-group** — consumes chat-messages + user-events
- **notification-consumer-group** — consumes notifications
- Both visible in Kafka UI → Consumer Groups
- Two independent consumers process the same events for different purposes

### 5. Redis — Distributed State & Pub/Sub
- Socket.io uses Redis adapter → events broadcast across both server instances
- User A connects to server-1, User B connects to server-2 → they see each other
- Without Redis adapter this would fail (each server isolated)

### 6. Horizontal Scaling (Multiple Server Instances)
- `chat-server-1` and `chat-server-2` are identical Node.js servers
- Nginx `ip_hash` routes WebSocket connections consistently
- Online users panel shows which server each user is connected to (s1/s2)

### 7. Fault Tolerance Demo
- Stop one Kafka broker: `docker stop kafka2`
- Messages still flow → Kafka replication ensures no data loss
- Start it back: `docker start kafka2` → it rejoins the cluster
- Stop one chat server: `docker stop chat-server-2`
- Nginx automatically routes all traffic to server-1

### 8. Message Persistence (MongoDB)
- All messages saved to MongoDB with sender, room, timestamp, serverId
- On page refresh → message history loads from database
- DB port 27017 accessible for direct inspection

## Demo Checklist

- [ ] Register 2 users in different browser tabs/incognito windows
- [ ] Show both connected to potentially different servers (sidebar shows s1/s2)
- [ ] Send messages → watch Kafka Dashboard light up (partition blocks, live feed)
- [ ] Open Kafka UI → show topics, partitions, offsets advancing
- [ ] React to messages (emoji reactions)
- [ ] Show typing indicator in real time
- [ ] Demonstrate fault tolerance by stopping kafka2 (messages still work)
- [ ] Show MongoDB persistence: refresh page → history loads

## Concepts Summary

| Concept              | Implementation                                      |
|----------------------|-----------------------------------------------------|
| Message Broker       | Apache Kafka (2 brokers, 3 partitions)              |
| Service Coordination | Apache ZooKeeper                                    |
| Distributed Cache    | Redis (Socket.io Redis Adapter)                     |
| Persistence Layer    | MongoDB                                             |
| Load Balancing       | Nginx (ip_hash for sticky WebSocket sessions)       |
| Horizontal Scaling   | 2 identical Node.js/Express/Socket.io instances     |
| Fault Tolerance      | Kafka replication factor 2, Nginx failover          |
| Real-time Transport  | WebSocket (Socket.io)                               |
| Message Ordering     | Kafka partitions keyed by room hash                 |
| Consumer Patterns    | Multiple consumer groups for analytics/notification |

## Useful Commands

```bash
# View logs for all services
docker compose logs -f

# View specific service logs
docker compose logs -f chat-server-1
docker compose logs -f kafka1

# Check running containers
docker compose ps

# Kill kafka2 to show fault tolerance
docker stop kafka2
docker start kafka2

# Access MongoDB shell
docker exec -it mongodb mongosh chatapp

# Access Redis CLI
docker exec -it redis redis-cli

# Stop everything
docker compose down
```

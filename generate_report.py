from docx import Document
from docx.shared import Pt, RGBColor, Inches, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy

doc = Document()

# ── Page margins ──────────────────────────────────────────────────────────────
for section in doc.sections:
    section.top_margin    = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin   = Cm(2.8)
    section.right_margin  = Cm(2.8)

# ── Style helpers ─────────────────────────────────────────────────────────────
def set_font(run, size, bold=False, italic=False, color=None):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.name = "Calibri"
    if color:
        run.font.color.rgb = RGBColor(*color)

def para_space(para, before=0, after=6):
    para.paragraph_format.space_before = Pt(before)
    para.paragraph_format.space_after  = Pt(after)

def add_heading(doc, text, level, color=(30, 64, 175)):
    p = doc.add_paragraph()
    run = p.add_run(text)
    sizes = {1: 20, 2: 15, 3: 13}
    set_font(run, sizes.get(level, 12), bold=True, color=color)
    para_space(p, before=14 if level == 1 else 10, after=4)
    return p

def add_body(doc, text, bold_parts=None):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(5)
    p.paragraph_format.line_spacing = Pt(14)
    run = p.add_run(text)
    set_font(run, 11)
    return p

def add_bullet(doc, text, indent=0):
    p = doc.add_paragraph(style="List Bullet")
    run = p.add_run(text)
    set_font(run, 11)
    p.paragraph_format.space_after = Pt(3)
    if indent:
        p.paragraph_format.left_indent = Inches(indent * 0.25)
    return p

def add_code_block(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_after  = Pt(4)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.left_indent  = Inches(0.3)
    run = p.add_run(text)
    run.font.name = "Courier New"
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(30, 30, 30)
    # light gray shading
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "F3F4F6")
    p._p.get_or_add_pPr().append(shd)
    return p

def add_table(doc, headers, rows, col_widths=None):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.LEFT

    # header row
    hdr = table.rows[0]
    for i, h in enumerate(headers):
        cell = hdr.cells[i]
        cell.text = h
        run = cell.paragraphs[0].runs[0]
        set_font(run, 10, bold=True, color=(255, 255, 255))
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:color"), "auto")
        shd.set(qn("w:fill"), "1E40AF")
        cell._tc.get_or_add_tcPr().append(shd)

    # data rows
    for ri, row_data in enumerate(rows):
        row = table.rows[ri + 1]
        fill = "EFF6FF" if ri % 2 == 0 else "FFFFFF"
        for ci, val in enumerate(row_data):
            cell = row.cells[ci]
            cell.text = str(val)
            run = cell.paragraphs[0].runs[0]
            set_font(run, 10)
            shd = OxmlElement("w:shd")
            shd.set(qn("w:val"), "clear")
            shd.set(qn("w:color"), "auto")
            shd.set(qn("w:fill"), fill)
            cell._tc.get_or_add_tcPr().append(shd)

    if col_widths:
        for i, w in enumerate(col_widths):
            for cell in table.columns[i].cells:
                cell.width = Inches(w)

    doc.add_paragraph()
    return table

# ══════════════════════════════════════════════════════════════════════════════
# TITLE PAGE
# ══════════════════════════════════════════════════════════════════════════════
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run("DistChat")
set_font(run, 32, bold=True, color=(30, 64, 175))
para_space(p, before=40, after=4)

p2 = doc.add_paragraph()
p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
run2 = p2.add_run("Distributed Real-Time Chat Application")
set_font(run2, 18, italic=True, color=(71, 85, 105))
para_space(p2, after=6)

p3 = doc.add_paragraph()
p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
run3 = p3.add_run("Project Report — Distributed Computing Mini Project")
set_font(run3, 12, color=(100, 116, 139))
para_space(p3, after=30)

doc.add_page_break()

# ══════════════════════════════════════════════════════════════════════════════
# 1. PROJECT OVERVIEW
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "1. Project Overview", 1)
add_body(doc,
    "DistChat is a distributed, real-time chat application built to demonstrate core distributed "
    "computing concepts in a working, production-style system. The application supports multi-user "
    "chat rooms, real-time messaging via WebSockets, message persistence, horizontal scaling, and "
    "fault tolerance — all running inside Docker containers orchestrated via Docker Compose.")

add_body(doc, "The project integrates five major distributed systems technologies:")

add_table(doc,
    ["Technology", "Role"],
    [
        ["Apache Kafka",     "Distributed message streaming and event bus"],
        ["Apache ZooKeeper", "Kafka cluster coordination and broker management"],
        ["Redis",            "Distributed state sharing and Socket.io pub/sub adapter"],
        ["MongoDB",          "Persistent message and user storage"],
        ["Nginx",            "Load balancing and reverse proxy"],
    ],
    col_widths=[2.0, 4.5]
)

# ══════════════════════════════════════════════════════════════════════════════
# 2. SYSTEM ARCHITECTURE
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "2. System Architecture", 1)

add_code_block(doc,
"Browser (React + Vite)  :3000\n"
"         │\n"
"         ▼\n"
"  [Nginx :80]  ──  ip_hash load balancer\n"
"    ├── [chat-server-1 :3001]  ──┐\n"
"    └── [chat-server-2 :3001]  ──┤\n"
"                                 │\n"
"              [Redis :6379] ◄── Socket.io Shared Adapter\n"
"                                 │\n"
"         ┌───────────────────────┤\n"
"         ▼                       ▼\n"
"  [Kafka Cluster]          [MongoDB :27017]\n"
"  ├── kafka1 :9092          Message Persistence\n"
"  └── kafka2 :9093\n"
"  [ZooKeeper :2181]"
)

add_heading(doc, "Component Descriptions", 2)

components = [
    ("Frontend (React + Vite)",
     "Single-page application running on port 3000. Connects to the backend via Socket.io WebSocket. "
     "Displays live chat rooms, online users, typing indicators, emoji reactions, and a real-time "
     "Kafka event stream dashboard."),
    ("Nginx (Port 80)",
     "Reverse proxy and load balancer. Uses ip_hash strategy to ensure WebSocket connections from "
     "the same client always route to the same backend server (sticky sessions). Configured with "
     "health checks and automatic failover (max_fails=3, fail_timeout=30s)."),
    ("chat-server-1 / chat-server-2 (Port 3001)",
     "Two identical Node.js / Express / Socket.io servers running in parallel. Each independently "
     "produces Kafka messages and runs consumer groups. Shared state is synchronized via the Redis "
     "Socket.io adapter."),
    ("Redis (Port 6379)",
     "Acts as the Socket.io distributed pub/sub adapter. Events emitted on server-1 are broadcast "
     "to server-2 through Redis, enabling seamless communication between users on different servers."),
    ("Apache Kafka (Ports 9092, 9093)",
     "Receives all chat messages and user events as a durable, ordered event log. Configured with "
     "2 brokers, 3 partitions for chat-messages, and replication factor 2 for fault tolerance."),
    ("ZooKeeper (Port 2181)",
     "Manages Kafka broker registration, topic configuration, leader election, and consumer group "
     "coordination."),
    ("MongoDB (Port 27017)",
     "Stores all messages and user accounts persistently. Messages are indexed by room and timestamp "
     "for fast history retrieval on page load."),
]

for title, desc in components:
    p = doc.add_paragraph()
    r1 = p.add_run(title + ": ")
    set_font(r1, 11, bold=True, color=(30, 64, 175))
    r2 = p.add_run(desc)
    set_font(r2, 11)
    p.paragraph_format.space_after = Pt(5)

# ══════════════════════════════════════════════════════════════════════════════
# 3. TECHNOLOGY STACK
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "3. Technology Stack", 1)

add_heading(doc, "3.1 Backend", 2)
add_table(doc,
    ["Package", "Version", "Purpose"],
    [
        ["Node.js",                    "LTS",       "Server runtime"],
        ["Express",                    "^4.18.2",   "HTTP REST API"],
        ["Socket.io",                  "^4.6.2",    "WebSocket real-time transport"],
        ["KafkaJS",                    "^2.2.4",    "Kafka producer/consumer client"],
        ["Mongoose",                   "^7.5.0",    "MongoDB ODM"],
        ["Redis",                      "^4.6.8",    "Redis client"],
        ["@socket.io/redis-adapter",   "^8.2.1",    "Distributed Socket.io adapter"],
        ["jsonwebtoken",               "^9.0.2",    "JWT authentication"],
        ["bcryptjs",                   "^2.4.3",    "Password hashing"],
    ],
    col_widths=[2.2, 1.2, 3.1]
)

add_heading(doc, "3.2 Frontend", 2)
add_table(doc,
    ["Package", "Version", "Purpose"],
    [
        ["React",            "^18.2.0", "UI framework"],
        ["Vite",             "^4.4.9",  "Build tool and dev server"],
        ["Socket.io-client", "^4.6.2",  "WebSocket client"],
        ["Axios",            "^1.5.0",  "HTTP requests"],
    ],
    col_widths=[2.2, 1.2, 3.1]
)

add_heading(doc, "3.3 Infrastructure Services", 2)
add_table(doc,
    ["Service", "Docker Image", "Port"],
    [
        ["ZooKeeper",    "confluentinc/cp-zookeeper:7.4.0",  "2181"],
        ["Kafka Broker 1","confluentinc/cp-kafka:7.4.0",    "9092"],
        ["Kafka Broker 2","confluentinc/cp-kafka:7.4.0",    "9093"],
        ["Kafka UI",     "provectuslabs/kafka-ui:latest",    "8080"],
        ["Redis",        "redis:7-alpine",                   "6379"],
        ["MongoDB",      "mongo:6",                          "27017"],
        ["Nginx",        "nginx:alpine",                     "80"],
        ["Frontend",     "Custom (Node/Vite)",               "3000"],
    ],
    col_widths=[1.8, 2.8, 1.0]
)

# ══════════════════════════════════════════════════════════════════════════════
# 4. DISTRIBUTED COMPUTING CONCEPTS
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "4. Distributed Computing Concepts Implemented", 1)

# 4.1 Kafka
add_heading(doc, "4.1 Apache Kafka — Message Streaming", 2)
add_body(doc,
    "Kafka is the central event bus of the application. Every chat message and user event is "
    "published to Kafka as an immutable, ordered log entry.")

add_body(doc, "Topics created at startup:")
add_table(doc,
    ["Topic", "Partitions", "Replication Factor", "Purpose"],
    [
        ["chat-messages",  "3", "2", "All chat messages"],
        ["user-events",    "2", "2", "Join / leave / disconnect events"],
        ["notifications",  "1", "2", "System notifications"],
    ],
    col_widths=[1.8, 1.0, 1.5, 2.2]
)

add_body(doc,
    "Messages are partitioned by room name using a hash function so that all messages in the "
    "same room always land in the same partition. This guarantees strict message ordering per "
    "room — a fundamental Kafka guarantee. Each message in the UI displays its assigned Kafka "
    "partition (p0, p1, p2) so the partitioning behaviour is directly observable.")

add_code_block(doc, "partition = hashRoom(roomName) % 3")

# 4.2 ZooKeeper
add_heading(doc, "4.2 Apache ZooKeeper — Cluster Coordination", 2)
add_body(doc, "ZooKeeper manages the Kafka cluster lifecycle:")
for item in [
    "Broker registration — each Kafka broker registers itself with ZooKeeper on startup.",
    "Leader election — ZooKeeper elects partition leaders among brokers.",
    "Consumer group coordination — tracks which consumer is assigned to which partition.",
    "Topic metadata — stores configuration for all topics.",
]:
    add_bullet(doc, item)

add_body(doc,
    "When a broker fails, ZooKeeper detects the loss via session timeout, triggers leader "
    "re-election for affected partitions, and restores availability automatically.")

# 4.3 Redis
add_heading(doc, "4.3 Redis — Distributed State and Pub/Sub", 2)
add_body(doc, "Redis serves two roles in this application:")
add_bullet(doc,
    "Socket.io Distributed Adapter: Events emitted on chat-server-1 are broadcast through "
    "Redis to chat-server-2, which delivers them to its connected clients. Without this, "
    "users on different servers could never communicate.")
add_bullet(doc,
    "Online User State: The connected-users map is kept consistent across server instances "
    "via Socket.io events propagated through Redis.")

add_code_block(doc,
    "User A (server-1) sends message\n"
    "  → server-1 emits to Redis\n"
    "    → Redis pub/sub → server-2 receives\n"
    "      → server-2 delivers to User B"
)

# 4.4 Horizontal Scaling
add_heading(doc, "4.4 Horizontal Scaling — Multiple Server Instances", 2)
add_body(doc,
    "Two identical backend servers (chat-server-1, chat-server-2) run in parallel on port 3001. "
    "Nginx distributes incoming connections between them using the ip_hash strategy, which hashes "
    "the client IP to always route the same client to the same server. This is essential for "
    "WebSocket connections that require session persistence. The online users panel in the UI "
    "shows which server (s1 or s2) each user is connected to, making scaling directly observable.")

# 4.5 Fault Tolerance
add_heading(doc, "4.5 Fault Tolerance", 2)
add_body(doc, "Kafka broker failure:")
add_bullet(doc,
    "Replication factor 2 means every partition's data exists on both kafka1 and kafka2.")
add_bullet(doc,
    "If kafka2 is stopped, ZooKeeper detects the failure, promotes replicas on kafka1 as new "
    "leaders, and messaging continues without data loss.")
add_bullet(doc,
    "When kafka2 restarts, it rejoins the cluster and syncs its replicas automatically.")

add_body(doc, "Chat server failure:")
add_bullet(doc,
    "Nginx is configured with max_fails=3 fail_timeout=30s per upstream server.")
add_bullet(doc,
    "If chat-server-2 becomes unresponsive, Nginx automatically routes all traffic to "
    "chat-server-1. Users may experience a brief reconnection but no data is lost.")

# 4.6 Consumer Groups
add_heading(doc, "4.6 Consumer Groups — Multiple Independent Consumers", 2)
add_body(doc, "Two separate Kafka consumer groups run on each server:")
add_table(doc,
    ["Consumer Group", "Subscribes To", "Purpose"],
    [
        ["analytics-consumer-group",    "chat-messages, user-events", "Real-time metrics and live Kafka activity stream in UI"],
        ["notification-consumer-group", "notifications",              "System notifications"],
    ],
    col_widths=[2.2, 1.8, 2.5]
)
add_body(doc,
    "Each group independently reads the same Kafka topics at its own pace without interfering "
    "with the other. This demonstrates Kafka's ability to fan out a single event stream to "
    "multiple independent consumers — a key advantage over traditional message queues.")

# 4.7 MongoDB
add_heading(doc, "4.7 Message Persistence — MongoDB", 2)
add_body(doc,
    "Every chat message is saved to MongoDB before being broadcast over WebSocket, ensuring "
    "durability. On room join, the server fetches the last 60 messages and sends them to the "
    "client as history. A page refresh loads full history instantly.")
add_body(doc, "The Message document stores:")
for f in [
    "content — message text (max 2000 characters)",
    "room — chat room identifier",
    "sender — reference to User document",
    "type — text, system, or image",
    "reactions — emoji reactions with user attribution",
    "serverId — which backend server processed the message",
    "kafkaPartition — Kafka partition the message was assigned to",
    "timestamp — creation time (indexed for fast range queries)",
]:
    add_bullet(doc, f)

# 4.8 Authentication
add_heading(doc, "4.8 JWT Authentication", 2)
add_body(doc,
    "Users register and log in via REST API (/api/auth). The server returns a JWT token signed "
    "with a shared secret. All Socket.io connections are authenticated via this token in the "
    "handshake middleware — unauthenticated connections are rejected before any events can be "
    "processed.")

# ══════════════════════════════════════════════════════════════════════════════
# 5. DATA FLOW
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "5. Data Flow — Sending a Message", 1)
add_code_block(doc,
    "1. User types message in React UI\n"
    "2. Frontend emits `send-message` via Socket.io WebSocket\n"
    "3. Nginx routes to chat-server-1 or chat-server-2 (ip_hash)\n"
    "4. Server saves message to MongoDB  (durability)\n"
    "5. Server emits `new-message` to Socket.io room\n"
    "   └─ Redis adapter broadcasts to all servers\n"
    "      └─ All connected clients in room receive message\n"
    "6. Server publishes to Kafka topic `chat-messages` (partition by room hash)\n"
    "7. Analytics consumer group receives Kafka event\n"
    "   └─ Emits `kafka-activity` via Socket.io → UI Kafka dashboard updates\n"
    "8. UI displays message with Kafka partition badge (p0 / p1 / p2)"
)

# ══════════════════════════════════════════════════════════════════════════════
# 6. API REFERENCE
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "6. API Endpoints", 1)
add_table(doc,
    ["Method", "Endpoint", "Description"],
    [
        ["POST", "/api/auth/register",   "Register a new user"],
        ["POST", "/api/auth/login",      "Login, returns JWT token"],
        ["GET",  "/api/messages/:room",  "Fetch message history for a room"],
        ["GET",  "/health",              "Server health status (serverId, uptime, clients)"],
        ["GET",  "/api/metrics",         "Kafka metrics, topic metadata, consumer groups"],
    ],
    col_widths=[0.8, 2.0, 3.7]
)

add_heading(doc, "7. Socket.io Events", 1)
add_heading(doc, "Client → Server", 2)
add_table(doc,
    ["Event", "Description"],
    [
        ["join-room",        "Join a chat room, receive message history"],
        ["leave-room",       "Leave a chat room"],
        ["send-message",     "Send a chat message"],
        ["typing",           "Broadcast typing indicator"],
        ["react-to-message", "Toggle emoji reaction on a message"],
    ],
    col_widths=[2.0, 4.5]
)
add_heading(doc, "Server → Client", 2)
add_table(doc,
    ["Event", "Description"],
    [
        ["new-message",            "Broadcast new chat message to room"],
        ["message-history",        "Send last 60 messages on room join"],
        ["online-users",           "Updated list of online users"],
        ["typing-indicator",       "Show / hide typing indicator"],
        ["room-event",             "User join / leave notification"],
        ["kafka-activity",         "Live Kafka event for dashboard"],
        ["kafka-metrics-update",   "Updated produced / consumed counts"],
        ["message-reaction-update","Updated reactions for a message"],
    ],
    col_widths=[2.2, 4.3]
)

# ══════════════════════════════════════════════════════════════════════════════
# 8. PROJECT STRUCTURE
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "8. Project Structure", 1)
add_code_block(doc,
    "dcmini/\n"
    "├── docker-compose.yml          All services definition\n"
    "├── start.sh                    One-command startup script\n"
    "├── stop.sh                     Shutdown script\n"
    "├── backend/\n"
    "│   ├── Dockerfile\n"
    "│   └── src/\n"
    "│       ├── server.js           Main server (Express + Socket.io)\n"
    "│       ├── kafka/\n"
    "│       │   ├── producer.js     Kafka producer + topic management\n"
    "│       │   └── consumer.js     Kafka consumer groups\n"
    "│       ├── models/\n"
    "│       │   ├── Message.js      MongoDB Message schema\n"
    "│       │   └── User.js         MongoDB User schema\n"
    "│       └── routes/\n"
    "│           ├── auth.js         Register / Login routes\n"
    "│           └── messages.js     Message history route\n"
    "├── frontend/\n"
    "│   ├── Dockerfile\n"
    "│   └── src/\n"
    "│       ├── App.jsx             Root component\n"
    "│       ├── components/         Chat UI components\n"
    "│       └── contexts/           React context providers\n"
    "└── nginx/\n"
    "    └── nginx.conf              Load balancer configuration"
)

# ══════════════════════════════════════════════════════════════════════════════
# 9. HOW TO RUN
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "9. How to Run", 1)
add_body(doc, "Prerequisite: Docker Desktop must be installed and running.")
add_code_block(doc,
    "# Start all services\n"
    "cd dcmini\n"
    "bash start.sh\n\n"
    "# Or manually\n"
    "docker compose up --build -d\n\n"
    "# Check container status\n"
    "docker compose ps\n\n"
    "# View live logs\n"
    "docker compose logs -f\n\n"
    "# Stop all services\n"
    "docker compose down"
)

add_body(doc, "Access Points:")
add_table(doc,
    ["Service", "URL"],
    [
        ["Chat Application",   "http://localhost:3000"],
        ["Kafka UI",           "http://localhost:8080"],
        ["Nginx Health Check", "http://localhost/health"],
    ],
    col_widths=[2.2, 4.3]
)

# ══════════════════════════════════════════════════════════════════════════════
# 10. FAULT TOLERANCE DEMO
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "10. Fault Tolerance Demo Commands", 1)
add_code_block(doc,
    "# Simulate Kafka broker failure — messages continue flowing\n"
    "docker stop kafka2\n"
    "docker start kafka2\n\n"
    "# Simulate chat server failure — Nginx auto-reroutes\n"
    "docker stop chat-server-2\n"
    "docker start chat-server-2\n\n"
    "# Access MongoDB shell\n"
    "docker exec -it mongodb mongosh chatapp\n\n"
    "# Access Redis CLI\n"
    "docker exec -it redis redis-cli"
)

# ══════════════════════════════════════════════════════════════════════════════
# 11. CONCEPTS SUMMARY TABLE
# ══════════════════════════════════════════════════════════════════════════════
add_heading(doc, "11. Distributed Systems Concepts Summary", 1)
add_table(doc,
    ["Concept", "Implementation in DistChat"],
    [
        ["Message Broker",        "Apache Kafka — 2 brokers, 3 partitions, replication factor 2"],
        ["Cluster Coordination",  "Apache ZooKeeper — broker registry, leader election"],
        ["Distributed Pub/Sub",   "Redis — Socket.io adapter for cross-server events"],
        ["Persistent Storage",    "MongoDB — messages and users with indexed queries"],
        ["Load Balancing",        "Nginx — ip_hash sticky sessions for WebSocket"],
        ["Horizontal Scaling",    "2 identical Node.js server instances"],
        ["Fault Tolerance",       "Kafka replication + Nginx automatic failover"],
        ["Real-time Transport",   "WebSocket via Socket.io"],
        ["Message Ordering",      "Kafka partitioning keyed by room name hash"],
        ["Consumer Patterns",     "Two independent consumer groups on the same topics"],
        ["Authentication",        "JWT tokens verified on every Socket.io connection"],
    ],
    col_widths=[2.2, 4.3]
)

# ── Footer note ───────────────────────────────────────────────────────────────
doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run("Report prepared for DC Mini Project — DistChat v1.0")
set_font(run, 10, italic=True, color=(100, 116, 139))

# ── Save ──────────────────────────────────────────────────────────────────────
out = r"C:\Users\ALROY\dcmini\DistChat_Project_Report.docx"
doc.save(out)
print(f"Saved: {out}")

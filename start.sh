#!/bin/bash
set -e

echo ""
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║       DistChat — Distributed Real-Time Chat App           ║"
echo "║   Apache Kafka · ZooKeeper · Redis · MongoDB · Nginx      ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""

if ! command -v docker &> /dev/null; then
  echo "❌ Docker not found. Please install Docker Desktop."
  exit 1
fi

if ! docker info &> /dev/null; then
  echo "❌ Docker is not running. Please start Docker Desktop."
  exit 1
fi

echo "🚀 Starting all services..."
echo ""
docker compose down --remove-orphans 2>/dev/null || true
docker compose up --build -d

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 15

echo ""
echo "✅ All services started!"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🌐 Chat App        → http://localhost:3000"
echo "  ⚡ Kafka UI        → http://localhost:8080"
echo "  ⚖️  Nginx LB        → http://localhost/health"
echo "  📋 API Server 1    → chat-server-1 (via nginx)"
echo "  📋 API Server 2    → chat-server-2 (via nginx)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📦 Services:"
docker compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"
echo ""
echo "📝 Logs: docker compose logs -f"
echo "🛑 Stop: docker compose down"
echo ""

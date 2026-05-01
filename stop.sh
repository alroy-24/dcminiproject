#!/bin/bash
echo "🛑 Stopping DistChat..."
docker compose down --remove-orphans
echo "✅ Done."

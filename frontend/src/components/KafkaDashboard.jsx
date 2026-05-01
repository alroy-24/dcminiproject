import React, { useState, useEffect, useRef } from 'react'

const TOPICS = [
  { name: 'chat-messages', partitions: 3, replication: 2, color: 'accent' },
  { name: 'user-events', partitions: 2, replication: 2, color: 'blue' },
  { name: 'notifications', partitions: 1, replication: 2, color: 'yellow' },
]

const BROKERS = [
  { id: 1, name: 'kafka1', port: 29092 },
  { id: 2, name: 'kafka2', port: 29093 },
]

export default function KafkaDashboard({ socket }) {
  const [metrics, setMetrics] = useState({ messagesProduced: 0, messagesConsumed: 0 })
  const [activity, setActivity] = useState([])
  const [activePartitions, setActivePartitions] = useState({})
  const [brokersOnline, setBrokersOnline] = useState({ kafka1: true, kafka2: true })
  const [throughput, setThroughput] = useState(0)
  const [consumerGroups] = useState(['analytics-consumer-group', 'notification-consumer-group'])
  const prevProduced = useRef(0)
  const throughputTimer = useRef(null)

  useEffect(() => {
    if (!socket) return

    const onActivity = (data) => {
      setActivity(prev => [data, ...prev].slice(0, 40))
      setActivePartitions(prev => ({
        ...prev,
        [`${data.topic}-${data.partition}`]: Date.now(),
      }))
    }

    const onMetrics = (data) => {
      setMetrics(data)
      const delta = data.messagesProduced - prevProduced.current
      prevProduced.current = data.messagesProduced
      setThroughput(Math.max(0, delta))
    }

    socket.on('kafka-activity', onActivity)
    socket.on('kafka-metrics-update', onMetrics)

    return () => {
      socket.off('kafka-activity', onActivity)
      socket.off('kafka-metrics-update', onMetrics)
    }
  }, [socket])

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now()
      setActivePartitions(prev => {
        const next = {}
        for (const [k, v] of Object.entries(prev)) {
          if (now - v < 3000) next[k] = v
        }
        return next
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const isPartitionActive = (topic, partition) =>
    !!activePartitions[`${topic}-${partition}`]

  function formatActivity(item) {
    return {
      topicClass: item.topic === 'chat-messages' ? '' : item.topic === 'user-events' ? 'user-events' : 'notifications',
      topicShort: item.topic.replace('chat-', '').replace('-', ' '),
    }
  }

  return (
    <div className="kafka-panel">
      <div className="kafka-panel-header">
        <span style={{ fontSize: 18 }}>⚡</span>
        <span className="kafka-panel-title">Kafka Dashboard</span>
        <span style={{ marginLeft: 'auto', fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
          Live
        </span>
        <span className="dot" style={{ marginLeft: 4 }} />
      </div>

      <div className="kafka-panel-body">

        {/* ZooKeeper */}
        <div className="kafka-card">
          <div className="kafka-card-title">🐘 ZooKeeper</div>
          <div className="zk-item"><span className="zk-key">host</span><span className="zk-value">zookeeper:2181</span></div>
          <div className="zk-item"><span className="zk-key">status</span><span className="zk-value">leader</span></div>
          <div className="zk-item"><span className="zk-key">role</span><span className="zk-value">coordinator</span></div>
          <div className="zk-item"><span className="zk-key">brokers</span><span className="zk-value">{Object.values(brokersOnline).filter(Boolean).length}/2 online</span></div>
        </div>

        {/* Brokers */}
        <div className="kafka-card">
          <div className="kafka-card-title">🖥 Kafka Brokers</div>
          <div className="broker-grid">
            {BROKERS.map(b => (
              <div key={b.id} className={`broker-item ${brokersOnline[b.name] ? 'online' : 'offline'}`}>
                <div className="broker-name">{b.name}</div>
                <div className={`broker-status ${brokersOnline[b.name] ? 'online' : 'offline'}`}>
                  <span className={`dot ${brokersOnline[b.name] ? '' : 'offline'}`} style={{ width: 5, height: 5 }} />
                  {brokersOnline[b.name] ? 'online' : 'offline'}
                </div>
                <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', marginTop: 2 }}>
                  :{b.port}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 2 }}>
                  {b.id === 1 ? 'leader' : 'follower'}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div className="kafka-card">
          <div className="kafka-card-title">📊 Message Stats</div>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value" style={{ color: 'var(--accent)' }}>{metrics.messagesProduced}</div>
              <div className="stat-label">Produced</div>
            </div>
            <div className="stat-item">
              <div className="stat-value" style={{ color: 'var(--green)' }}>{metrics.messagesConsumed}</div>
              <div className="stat-label">Consumed</div>
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-dim)', marginBottom: 4 }}>
              <span>Throughput</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{throughput} msg/tick</span>
            </div>
            <div className="throughput-bar-container">
              <div
                className="throughput-bar"
                style={{ width: `${Math.min(throughput * 20, 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Topics */}
        <div className="kafka-card">
          <div className="kafka-card-title">📌 Topics & Partitions</div>
          {TOPICS.map(t => (
            <div key={t.name}>
              <div className="topic-item">
                <span className="topic-name">{t.name}</span>
                <div className="topic-meta">
                  <span className="tag tag-blue">P:{t.partitions}</span>
                  <span className="tag tag-green">R:{t.replication}</span>
                </div>
              </div>
              <div className="partition-viz" style={{ marginBottom: 8 }}>
                {Array.from({ length: t.partitions }, (_, i) => (
                  <div
                    key={i}
                    className={`partition-block p${i} ${isPartitionActive(t.name, i) ? 'active' : 'inactive'}`}
                  >
                    P{i}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Consumer Groups */}
        <div className="kafka-card">
          <div className="kafka-card-title">👥 Consumer Groups</div>
          {consumerGroups.map(g => (
            <div key={g} className="consumer-group-item">
              <span className="group-name">{g}</span>
              <span className="tag tag-green">active</span>
            </div>
          ))}
        </div>

        {/* Live Activity Feed */}
        <div className="kafka-card">
          <div className="kafka-card-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>🔴 Live Event Stream</span>
            <span style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>{activity.length}</span>
          </div>
          <div className="activity-feed">
            {activity.length === 0 ? (
              <div style={{ color: 'var(--text-dim)', fontSize: 11, fontFamily: 'var(--font-mono)', padding: '8px 0' }}>
                Waiting for events...
              </div>
            ) : (
              activity.map(item => {
                const { topicClass, topicShort } = formatActivity(item)
                return (
                  <div key={item.id} className={`activity-item ${topicClass}`}>
                    <div>
                      <span className="activity-topic">{topicShort}</span>
                      {' '}
                      <span className="activity-partition">P{item.partition}</span>
                      {' '}
                      <span className="activity-offset">@{item.offset}</span>
                    </div>
                    <div className="activity-preview">{item.preview}</div>
                    <div className="activity-time">{new Date(item.timestamp).toLocaleTimeString()}</div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', textAlign: 'center', padding: '4px 0' }}>
          Kafka UI → localhost:8080
        </div>
      </div>
    </div>
  )
}

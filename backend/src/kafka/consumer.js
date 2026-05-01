const { Kafka, logLevel } = require('kafkajs');

const kafka = new Kafka({
  clientId: `chat-consumer-${process.env.SERVER_ID || 'default'}`,
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  logLevel: logLevel.WARN,
  retry: {
    initialRetryTime: 300,
    retries: 10,
    multiplier: 1.5,
    maxRetryTime: 30000,
  },
});

async function initConsumer(io, metrics) {
  const analyticsConsumer = kafka.consumer({
    groupId: 'analytics-consumer-group',
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
    rebalanceTimeout: 60000,
  });

  const notificationConsumer = kafka.consumer({
    groupId: 'notification-consumer-group',
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
  });

  await analyticsConsumer.connect();
  await notificationConsumer.connect();

  metrics.activeConsumerGroups = ['analytics-consumer-group', 'notification-consumer-group'];

  await analyticsConsumer.subscribe({
    topics: ['chat-messages', 'user-events'],
    fromBeginning: false,
  });

  await notificationConsumer.subscribe({
    topics: ['notifications'],
    fromBeginning: false,
  });

  await analyticsConsumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      metrics.messagesConsumed++;

      let preview = '';
      try {
        const data = JSON.parse(message.value.toString());
        preview = data.content || data.type || data.preview || 'event';
      } catch {
        preview = message.value.toString().slice(0, 40);
      }

      const activity = {
        id: `${topic}-${partition}-${message.offset}`,
        topic,
        partition: Number(partition),
        offset: Number(message.offset),
        key: message.key?.toString() || '',
        timestamp: new Date().toISOString(),
        group: 'analytics-consumer-group',
        serverId: process.env.SERVER_ID,
        preview: preview.slice(0, 50),
        broker: Number(partition) === 0 ? 'kafka1' : 'kafka2',
      };

      io.emit('kafka-activity', activity);
      io.emit('kafka-metrics-update', {
        messagesProduced: metrics.messagesProduced,
        messagesConsumed: metrics.messagesConsumed,
        activeConsumerGroups: metrics.activeConsumerGroups,
      });
    },
  });

  await notificationConsumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      metrics.messagesConsumed++;

      let preview = '';
      try {
        const data = JSON.parse(message.value.toString());
        preview = data.type || 'notification';
      } catch {
        preview = 'notification';
      }

      io.emit('kafka-activity', {
        id: `${topic}-${partition}-${message.offset}`,
        topic,
        partition: Number(partition),
        offset: Number(message.offset),
        key: message.key?.toString() || '',
        timestamp: new Date().toISOString(),
        group: 'notification-consumer-group',
        serverId: process.env.SERVER_ID,
        preview: preview.slice(0, 50),
        broker: 'kafka1',
      });
    },
  });

  console.log(`[Kafka] Consumers initialized on ${process.env.SERVER_ID}`);
}

module.exports = { initConsumer };

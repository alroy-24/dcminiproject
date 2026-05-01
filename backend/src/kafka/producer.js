const { Kafka, Partitioners, logLevel } = require('kafkajs');

const kafka = new Kafka({
  clientId: `chat-producer-${process.env.SERVER_ID || 'default'}`,
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  logLevel: logLevel.WARN,
  retry: {
    initialRetryTime: 300,
    retries: 10,
    multiplier: 1.5,
    maxRetryTime: 30000,
  },
});

let producer = null;

async function initProducer() {
  producer = kafka.producer({
    createPartitioner: Partitioners.LegacyPartitioner,
    allowAutoTopicCreation: true,
    transactionTimeout: 30000,
  });

  await producer.connect();
  console.log(`[Kafka] Producer connected on ${process.env.SERVER_ID}`);

  const admin = kafka.admin();
  await admin.connect();

  try {
    const existing = await admin.listTopics();
    const topics = [
      { topic: 'chat-messages', numPartitions: 3, replicationFactor: 2 },
      { topic: 'user-events', numPartitions: 2, replicationFactor: 2 },
      { topic: 'notifications', numPartitions: 1, replicationFactor: 2 },
    ].filter(t => !existing.includes(t.topic));

    if (topics.length > 0) {
      await admin.createTopics({ topics, waitForLeaders: true });
      console.log('[Kafka] Topics created:', topics.map(t => t.topic).join(', '));
    }
  } catch (err) {
    console.warn('[Kafka] Topic creation:', err.message);
  }

  await admin.disconnect();
}

async function sendMessage(topic, payload, key = null) {
  if (!producer) throw new Error('Kafka producer not initialized');

  await producer.send({
    topic,
    messages: [{
      key: key ? String(key) : String(Date.now()),
      value: JSON.stringify(payload),
      timestamp: String(Date.now()),
    }],
  });
}

async function getTopicMetadata() {
  const admin = kafka.admin();
  await admin.connect();
  try {
    const metadata = await admin.fetchTopicMetadata({
      topics: ['chat-messages', 'user-events', 'notifications'],
    });
    const groups = await admin.listGroups();
    await admin.disconnect();
    return { metadata, groups };
  } catch {
    await admin.disconnect();
    return null;
  }
}

module.exports = { initProducer, sendMessage, getTopicMetadata };

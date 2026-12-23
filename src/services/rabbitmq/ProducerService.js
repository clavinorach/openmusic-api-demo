const amqp = require('amqplib');

const ProducerService = {
  async sendMessage(queue, message) {
    const connection = await amqp.connect(process.env.RABBITMQ_SERVER || 'amqp://127.0.0.1:5672');
    try {
      const channel = await connection.createConfirmChannel();
      try {
        await channel.assertQueue(queue, { durable: true });
        channel.sendToQueue(queue, Buffer.from(message), { persistent: true });
        await channel.waitForConfirms();
      } finally {
        await channel.close();
      }
    } finally {
      await connection.close();
    }
  },
};

module.exports = ProducerService;

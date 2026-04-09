const dotenv = require('dotenv');
const knex = require('knex');
const logger = require('./utils/logger');

dotenv.config();

const db = knex({
  client: 'mysql2',
  connection: {
    host: process.env.MYSQL_HOST || 'localhost',
    port: process.env.MYSQL_PORT ? Number(process.env.MYSQL_PORT) : 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'ecommerce'
  },
  pool: {
    min: 0,
    max: 10
  }
});

async function testConnection() {
  try {
    await db.raw('SELECT 1');
    logger.info('MySQL connection: OK');
  } catch (err) {
    logger.error({ err }, 'MySQL connection error');
  }
}

module.exports = {
  db,
  testConnection
};


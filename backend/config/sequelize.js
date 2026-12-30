import 'dotenv/config';
import { Sequelize } from 'sequelize';

const ssl = process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false;
const sequelize = new Sequelize(process.env.DATABASE_URL || 'postgres://localhost/pinit', {
  dialect: 'postgres',
  logging: false,
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
  dialectOptions: { ssl },
});

export default sequelize;

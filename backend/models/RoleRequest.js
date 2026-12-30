import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

export default sequelize.define(
  'RoleRequest',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    organizationId: { type: DataTypes.UUID, allowNull: false },
    userId: { type: DataTypes.UUID, allowNull: false },
  },
  { indexes: [{ unique: true, fields: ['organizationId', 'userId'] }] }
);

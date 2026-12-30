import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

const OrganizationMember = sequelize.define(
  'OrganizationMember',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Organizations',
        key: 'id',
      },
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id',
      },
    },
    role: {
      type: DataTypes.ENUM('owner', 'admin', 'publisher', 'member'),
      defaultValue: 'member',
    },
  },
  {
    timestamps: true,
    indexes: [{ unique: true, fields: ['organizationId', 'userId'] }],
  }
);

export default OrganizationMember;

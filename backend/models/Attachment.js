import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

export default sequelize.define('Attachment', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  postId: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  mime: { type: DataTypes.STRING, allowNull: false },
  content: { type: DataTypes.BLOB, allowNull: false },
});

import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

export default sequelize.define('NoticeRead', {
  userId: { type: DataTypes.UUID, primaryKey: true },
  postId: { type: DataTypes.UUID, primaryKey: true },
});

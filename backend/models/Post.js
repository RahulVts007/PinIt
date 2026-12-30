import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

const Post = sequelize.define(
  'Post',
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
    createdBy: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id',
      },
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    pinned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    priority: { type: DataTypes.STRING, allowNull: false, defaultValue: 'normal' },
    dueDate: { type: DataTypes.DATE },
    publishAt: { type: DataTypes.DATE },
    expiresAt: { type: DataTypes.DATE },
    link: { type: DataTypes.STRING(2000) },
    published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    type: {
      type: DataTypes.ENUM(
        'idea',
        'bug',
        'feature',
        'discussion',
        'general',
        'announcement',
        'exam',
        'placement',
        'event',
        'assignment',
        'scholarship'
      ),
      defaultValue: 'general',
    },
  },
  {
    timestamps: true,
  }
);

export default Post;

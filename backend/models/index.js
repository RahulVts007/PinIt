import User from './User.js';
import Organization from './Organization.js';
import OrganizationMember from './OrganizationMember.js';
import Post from './Post.js';
import PostTag from './PostTag.js';
import Reminder from './Reminder.js';
import Notification from './Notification.js';
import Bookmark from './Bookmark.js';
import RoleRequest from './RoleRequest.js';
import NoticeRead from './NoticeRead.js';
import AuditLog from './AuditLog.js';
import Attachment from './Attachment.js';

Organization.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
Organization.hasMany(OrganizationMember, {
  foreignKey: 'organizationId',
  as: 'members',
  onDelete: 'CASCADE',
});
OrganizationMember.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
Organization.hasMany(Post, { foreignKey: 'organizationId', onDelete: 'CASCADE' });
Post.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
Post.hasMany(PostTag, { foreignKey: 'postId', as: 'tags', onDelete: 'CASCADE' });
Post.hasMany(Attachment, { foreignKey: 'postId', as: 'attachments', onDelete: 'CASCADE' });
Organization.hasMany(Reminder, { foreignKey: 'organizationId', onDelete: 'CASCADE' });
Reminder.belongsTo(Organization, { foreignKey: 'organizationId' });
Reminder.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
for (const Model of [Bookmark, NoticeRead]) {
  Model.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
  Model.belongsTo(Post, { foreignKey: 'postId', onDelete: 'CASCADE' });
}
Organization.hasMany(RoleRequest, { foreignKey: 'organizationId', onDelete: 'CASCADE' });
RoleRequest.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
Organization.hasMany(AuditLog, { foreignKey: 'organizationId', onDelete: 'CASCADE' });
AuditLog.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });

export {
  User,
  Organization,
  OrganizationMember,
  Post,
  PostTag,
  Reminder,
  Notification,
  Bookmark,
  RoleRequest,
  NoticeRead,
  AuditLog,
  Attachment,
};

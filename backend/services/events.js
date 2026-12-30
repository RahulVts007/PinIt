import { Notification, OrganizationMember, AuditLog } from '../models/index.js';

let io;
export function setSocket(server) {
  io = server;
}
export function refreshUser(userId) {
  io?.to(userId).emit('refresh');
}
export async function refreshOrganization(organizationId) {
  const members = await OrganizationMember.findAll({ where: { organizationId } });
  members.forEach((member) => refreshUser(member.userId));
}
export async function notify(userId, type, message, transaction) {
  await Notification.create({ userId, type, message }, { transaction });
}
export async function notifyMembers(post, transaction) {
  const members = await OrganizationMember.findAll({
    where: { organizationId: post.organizationId },
    transaction,
  });
  await Notification.bulkCreate(
    members
      .filter((m) => m.userId !== post.createdBy)
      .map((m) => ({
        userId: m.userId,
        type: 'notice',
        message: 'New notice: ' + post.title,
      })),
    { transaction }
  );
}
export async function audit(req, organizationId, action, transaction) {
  await AuditLog.create({ organizationId, actorId: req.userId, action }, { transaction });
}

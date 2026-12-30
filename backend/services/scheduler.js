import { Op } from 'sequelize';
import sequelize from '../config/sequelize.js';
import { Post, Reminder, OrganizationMember } from '../models/index.js';
import { notify, notifyMembers, refreshUser, refreshOrganization } from './events.js';

export async function runJobs(now = new Date()) {
  const published = await sequelize.transaction(async (transaction) => {
    const pending = await Post.findAll({
      where: { published: false, publishAt: { [Op.lte]: now } },
      transaction,
      lock: true,
      skipLocked: true,
    });
    for (const post of pending) {
      await post.update({ published: true }, { transaction });
      if (!post.expiresAt || post.expiresAt > now) await notifyMembers(post, transaction);
    }
    return pending;
  });
  for (const post of published) await refreshOrganization(post.organizationId);
  const users = await sequelize.transaction(async (transaction) => {
    const reminders = await Reminder.findAll({
      where: { notified: false, isCompleted: false, dueDate: { [Op.lte]: now } },
      transaction,
      lock: true,
      skipLocked: true,
    });
    for (const reminder of reminders) {
      const member = await OrganizationMember.findOne({
        where: { userId: reminder.userId, organizationId: reminder.organizationId },
        transaction,
      });
      if (member) await notify(reminder.userId, 'reminder', 'Reminder due: ' + reminder.title, transaction);
      await reminder.update({ notified: true }, { transaction });
    }
    return reminders.map((r) => r.userId);
  });
  users.forEach(refreshUser);
}

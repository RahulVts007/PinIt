import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as connectSocket } from 'socket.io-client';
import sequelize from '../config/sequelize.js';
import { start, app as expressApp } from '../server.js';
import { migrate } from '../config/migrate.js';
import { runJobs } from '../services/scheduler.js';
import { Post, Reminder, Organization } from '../models/index.js';

let app,
  base,
  owner = '',
  member = '',
  outsider = '',
  extra = '',
  ownerId,
  memberId,
  outsiderId,
  extraId,
  org,
  post,
  attachment,
  scheduled,
  reminder;
const unique = Date.now();
const pw = 'Example-password-123';
let checks = 0;
async function request(method, path, cookie = '', body, expected = 200) {
  const headers = cookie ? { Cookie: cookie } : {};
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(base + '/api' + path, { method, headers, body });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : await response.arrayBuffer();
  assert.equal(response.status, expected, method + ' ' + path + ': ' + JSON.stringify(data));
  checks++;
  return {
    data: data.data,
    full: data,
    cookie: response.headers.get('set-cookie')?.split(';')[0],
    headers: response.headers,
  };
}
async function register(name) {
  const r = await request(
    'POST',
    '/auth/register',
    '',
    { name, email: name + unique + '@example.com', password: pw },
    201
  );
  assert.match(r.headers.get('set-cookie'), /HttpOnly/i);
  assert.equal(r.data.password, undefined);
  return r;
}
before(async () => {
  assert.match(process.env.DATABASE_URL || '', /_test(?:\?|$)/, 'Use a separate database ending in _test.');
  app = await start(0);
  base = 'http://127.0.0.1:' + app.server.address().port;
});
after(async () => {
  console.log('HTTP checks passed:', checks);
  await app?.close();
  await sequelize.close();
});
test('complete PinIt workflows and authorization', async () => {
  await request('GET', '/health');
  await request('GET', '/organizations', '', undefined, 401);
  await request('POST', '/auth/register', '', { name: 'Invalid', email: 'bad', password: '123' }, 400);
  const o = await register('owner');
  owner = o.cookie;
  ownerId = o.data.id;
  const m = await register('member');
  member = m.cookie;
  memberId = m.data.id;
  const x = await register('outsider');
  outsider = x.cookie;
  outsiderId = x.data.id;
  const e = await register('extra');
  extra = e.cookie;
  extraId = e.data.id;
  await request(
    'POST',
    '/auth/register',
    '',
    { name: 'Owner', email: 'owner' + unique + '@example.com', password: pw },
    409
  );
  await request(
    'POST',
    '/auth/login',
    '',
    { email: 'owner' + unique + '@example.com', password: 'wrong' },
    401
  );
  const login = await request('POST', '/auth/login', '', {
    email: 'owner' + unique + '@example.com',
    password: pw,
  });
  assert.ok(login.cookie);
  await request('PATCH', '/auth/profile', owner, { name: 'Updated owner' });
  assert.equal((await request('GET', '/auth/profile', owner)).data.name, 'Updated owner');
  const created = await request(
    'POST',
    '/organizations',
    owner,
    { name: 'College board', description: 'Private campus notices' },
    201
  );
  org = created.data.id;
  let invite = created.data.inviteCode;
  assert.equal(created.data.role, 'owner');
  assert.ok(created.data.inviteExpiresAt);
  await request('GET', '/organizations/' + org, outsider, undefined, 403);
  await request('POST', '/organizations/join', member, { inviteCode: 'wrong' }, 404);
  await request('POST', '/organizations/join', member, { inviteCode: invite }, 201);
  await request('POST', '/organizations/join', extra, { inviteCode: invite }, 201);
  assert.match((await request('POST', '/organizations/join', member, { inviteCode: invite }, 409)).full.message, /already a member/);
  assert.equal((await request('GET', '/organizations', member)).data[0].memberCount, 3);
  assert.equal((await request('GET', '/organizations/' + org, member)).data.inviteCode, undefined);
  assert.equal((await request('GET', '/organizations/' + org + '/members', member)).data.length, 3);
  await request('PATCH', '/organizations/' + org, member, { name: 'No' }, 403);
  const payload = {
    organizationId: org,
    title: 'Exam schedule',
    description: 'Important exam details',
    type: 'exam',
    tags: ['semester', 'semester', 'registration'],
    priority: 'urgent',
    dueDate: new Date(Date.now() + 86400000).toISOString(),
    pinned: true,
    link: 'https://example.org',
  };
  await request('POST', '/posts', outsider, payload, 403);
  await request('POST', '/posts', member, payload, 403);
  await request('POST', '/posts', owner, { ...payload, link: 'javascript:alert(1)' }, 400);
  const socket = connectSocket(base, {
    extraHeaders: { Cookie: member },
    transports: ['websocket'],
    reconnection: false,
  });
  try {
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      setTimeout(() => reject(Error('Socket connection timed out')), 3000).unref();
    });
    const event = new Promise((resolve, reject) => {
      socket.once('refresh', resolve);
      setTimeout(() => reject(Error('Socket refresh timed out')), 3000).unref();
    });
    post = (await request('POST', '/posts', owner, payload, 201)).data.id;
    await event;
  } finally {
    socket.disconnect();
  }
  const feed = (await request('GET', '/posts/organization/' + org, member)).data;
  assert.equal(feed[0].id, post);
  assert.equal(feed[0].tags.length, 2);
  assert.equal(feed[0].pinned, true);
  await request('GET', '/posts/organization/' + org, outsider, undefined, 403);
  await request('GET', '/posts/' + post, outsider, undefined, 403);
  assert.equal((await request('GET', '/posts/search', outsider)).data.length, 0);
  assert.equal((await request('GET', '/posts/search?search=registration', member)).data.length, 1);
  assert.equal((await request('GET', '/posts/search?type=event', member)).data.length, 0);
  await request('PATCH', '/posts/' + post, member, payload, 403);
  await request('DELETE', '/posts/' + post, member, undefined, 403);
  await request('PATCH', '/posts/' + post, owner, { ...payload, title: 'Updated exam schedule' });
  await request('PUT', '/posts/' + post + '/bookmark', member, { saved: true });
  assert.equal((await request('GET', '/posts/search?saved=true', member)).data[0].id, post);
  await request('PUT', '/posts/' + post + '/read', member, {});
  assert.equal((await request('GET', '/posts/' + post + '/reads', owner)).data.count, 1);
  await request('GET', '/posts/' + post + '/reads', member, undefined, 403);
  const file = new FormData();
  file.append('file', new Blob(['%PDF-1.4\nExample test file'], { type: 'application/pdf' }), 'test.pdf');
  attachment = (await request('POST', '/posts/' + post + '/attachments', owner, file, 201)).data.id;
  const download = await request('GET', '/posts/' + post + '/attachments/' + attachment, member);
  assert.match(download.headers.get('content-disposition'), /attachment/);
  await request('GET', '/posts/' + post + '/attachments/' + attachment, outsider, undefined, 403);
  const bad = new FormData();
  bad.append('file', new Blob(['<html>bad</html>']), 'bad.html');
  await request('POST', '/posts/' + post + '/attachments', owner, bad, 400);
  const tooBig = new FormData();
  tooBig.append('file', new Blob(['%PDF-1.4\n', Buffer.alloc(5 * 1024 * 1024)]), 'large.pdf');
  assert.match((await request('POST', '/posts/' + post + '/attachments', owner, tooBig, 413)).full.message, /5 MB/);
  const unicode = new FormData();
  unicode.append('file', new Blob(['%PDF-1.4\nUnicode fixture']), 'परीक्षा.pdf');
  const uploaded = (await request('POST', '/posts/' + post + '/attachments', owner, unicode, 201)).data;
  assert.equal(uploaded.name, 'परीक्षा.pdf');
  const names = (await request('GET', '/posts/' + post, member)).data.attachments.map((a) => a.name);
  assert.deepEqual(new Set(names), new Set(['test.pdf', 'परीक्षा.pdf']));
  const unicodeDownload = await request('GET', '/posts/' + post + '/attachments/' + uploaded.id, member);
  assert.match(decodeURIComponent(unicodeDownload.headers.get('content-disposition')), /परीक्षा.pdf/);
  assert.equal(Buffer.from(unicodeDownload.full).toString(), '%PDF-1.4\nUnicode fixture');
  await request('DELETE', '/posts/' + post + '/attachments/' + uploaded.id, owner);
  await request('DELETE', '/posts/' + post + '/attachments/' + attachment, owner);
  await request('POST', '/organizations/' + org + '/request-publisher', member, {}, 201);
  assert.match((await request('POST', '/organizations/' + org + '/request-publisher', member, {}, 409)).full.message, /pending publisher request/);
  await request('GET', '/organizations/' + org + '/requests', member, undefined, 403);
  const roleRequest = (await request('GET', '/organizations/' + org + '/requests', owner)).data[0];
  await request('PATCH', '/organizations/' + org + '/requests/' + roleRequest.id, owner, { approve: true });
  assert.equal((await request('GET', '/organizations/' + org, member)).data.role, 'publisher');
  const publisherPost = (
    await request('POST', '/posts', member, { ...payload, title: 'Publisher notice' }, 201)
  ).data;
  assert.equal(publisherPost.pinned, false);
  await request('PATCH', '/posts/' + publisherPost.id, member, { ...payload, title: 'Publisher update' });
  await request('DELETE', '/posts/' + publisherPost.id, owner);
  await request('POST', '/organizations/' + org + '/request-publisher', extra, {}, 201);
  const decline = (await request('GET', '/organizations/' + org + '/requests', owner)).data[0];
  await request('PATCH', '/organizations/' + org + '/requests/' + decline.id, owner, { approve: false });
  await request('PATCH', '/organizations/' + org + '/members/' + memberId, owner, { role: 'admin' });
  await request('PATCH', '/organizations/' + org + '/members/' + ownerId, member, { role: 'member' }, 403);
  await request('DELETE', '/organizations/' + org + '/members/' + ownerId, member, undefined, 403);
  await request('PATCH', '/organizations/' + org + '/members/' + extraId, member, { role: 'admin' }, 403);
  await request(
    'POST',
    '/reminders',
    outsider,
    { organizationId: org, title: 'Foreign', dueDate: payload.dueDate },
    403
  );
  reminder = (
    await request(
      'POST',
      '/reminders',
      member,
      { organizationId: org, title: 'Deadline reminder', dueDate: payload.dueDate },
      201
    )
  ).data.id;
  await request('PATCH', '/reminders/' + reminder + '/complete', outsider, { completed: true }, 404);
  await request('PATCH', '/reminders/' + reminder + '/complete', member, { completed: true });
  await request('PATCH', '/reminders/' + reminder + '/complete', member, { completed: false });
  const params = new URLSearchParams({
    from: new Date().toISOString(),
    to: new Date(Date.now() + 2 * 86400000).toISOString(),
  });
  assert.ok(
    (await request('GET', '/reminders/calendar?' + params, member)).data.some((r) => r.id === reminder)
  );
  await Reminder.update({ dueDate: new Date(Date.now() - 1000) }, { where: { id: reminder } });
  scheduled = (
    await request(
      'POST',
      '/posts',
      owner,
      { ...payload, title: 'Scheduled notice', publishAt: new Date(Date.now() + 3600000).toISOString() },
      201
    )
  ).data.id;
  assert.equal(
    (await request('GET', '/posts/organization/' + org, extra)).data.some((p) => p.id === scheduled),
    false
  );
  assert.equal(
    (await request('GET', '/posts/organization/' + org + '?manage=true', owner)).data.some(
      (p) => p.id === scheduled
    ),
    true
  );
  const later = new Date(Date.now() + 7200000).toISOString();
  const rescheduled = (await request('PATCH', '/posts/' + scheduled, owner, { ...payload, title: 'Scheduled notice', publishAt: later })).data;
  assert.equal(rescheduled.publishAt, later);
  assert.equal(rescheduled.published, false);
  await request('PATCH', '/posts/' + scheduled, owner, { ...payload, publishAt: later, expiresAt: new Date(Date.now() + 3600000).toISOString() }, 400);
  assert.equal((await request('GET', '/posts/' + scheduled, owner)).data.publishAt, later);
  // Advance the scheduler clock without rewriting the date stored by the PATCH request.
  await runJobs(new Date(new Date(later).getTime() - 1));
  await request('GET', '/posts/' + scheduled, extra, undefined, 404);
  await runJobs(new Date(later));
  await runJobs(new Date(later));
  assert.equal(
    (await request('GET', '/posts/organization/' + org, extra)).data.some((p) => p.id === scheduled),
    true
  );
  await request('PATCH', '/posts/' + scheduled, owner, { ...payload, publishAt: new Date(Date.now() + 10800000).toISOString() }, 409);
  const immediate = (await request('POST', '/posts', owner, { ...payload, title: 'Publish now regression', publishAt: later }, 201)).data;
  const publishedNow = (await request('PATCH', '/posts/' + immediate.id, owner, { ...payload, title: immediate.title, publishAt: null })).data;
  assert.equal(publishedNow.published, true);
  assert.equal(publishedNow.publishAt, null);
  await runJobs();
  await request('GET', '/posts/' + immediate.id, extra);
  const notifications = (await request('GET', '/notifications', member)).data;
  assert.equal(notifications.filter((n) => n.message === 'New notice: Publish now regression').length, 1);
  assert.equal(notifications.filter((n) => n.message === 'Reminder due: Deadline reminder').length, 1);
  assert.equal(notifications.filter((n) => n.message === 'New notice: Scheduled notice').length, 1);
  await request('POST', '/notifications', member, { userId: ownerId, message: 'Unauthorized' }, 404);
  await request('PATCH', '/notifications/' + notifications[0].id + '/read', member, {});
  await request('PATCH', '/notifications/read-all', member, {});
  assert.equal((await request('GET', '/notifications', member)).full.unread, 0);
  await request('DELETE', '/notifications/' + notifications[0].id, member);
  await request('DELETE', '/reminders/' + reminder, member);
  await Post.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { id: scheduled } });
  assert.equal(
    (await request('GET', '/posts/organization/' + org, extra)).data.some((p) => p.id === scheduled),
    false
  );
  await request('PATCH', '/organizations/' + org, owner, { name: 'Renamed college', description: 'Updated' });
  invite = (await request('POST', '/organizations/' + org + '/invite', owner, {})).data.inviteCode;
  assert.notEqual(invite, created.data.inviteCode);
  await request('POST', '/organizations/join', outsider, { inviteCode: created.data.inviteCode }, 404);
  await Organization.update({ inviteExpiresAt: new Date(Date.now() - 1000) }, { where: { id: org } });
  await request('POST', '/organizations/join', outsider, { inviteCode: invite }, 404);
  invite = (await request('POST', '/organizations/' + org + '/invite', owner, {})).data.inviteCode;
  await request('POST', '/organizations/join', outsider, { inviteCode: invite }, 201);
  await request('DELETE', '/organizations/' + org + '/members/' + outsiderId, owner);
  await request('GET', '/organizations/' + org, outsider, undefined, 403);
  await request('POST', '/organizations/' + org + '/leave', extra, {});
  await request('GET', '/organizations/' + org, extra, undefined, 403);
  assert.ok((await request('GET', '/organizations/' + org + '/audit', owner)).data.length > 0);
  await request('POST', '/organizations/' + org + '/leave', owner, {}, 403);
  await request('DELETE', '/organizations/' + org, member, undefined, 403);
  await request('POST', '/organizations/' + org + '/transfer', member, { userId: ownerId }, 403);
  await request('POST', '/organizations/' + org + '/transfer', owner, { userId: memberId });
  assert.equal((await request('GET', '/organizations/' + org, member)).data.role, 'owner');
  await request('DELETE', '/organizations/' + org, owner, undefined, 403);
  await request('POST', '/organizations/' + org + '/transfer', member, { userId: ownerId });
  await request(
    'POST',
    '/auth/change-password',
    owner,
    { currentPassword: 'incorrect', newPassword: 'New-password-123', confirmPassword: 'New-password-123' },
    400
  );
  const changed = await request('POST', '/auth/change-password', owner, {
    currentPassword: pw,
    newPassword: 'New-password-123',
    confirmPassword: 'New-password-123',
  });
  await request('GET', '/auth/profile', owner, undefined, 401);
  owner = changed.cookie;
  await request('DELETE', '/organizations/' + org, owner);
  assert.equal((await request('GET', '/organizations', member)).data.length, 0);
  await request('POST', '/auth/logout', owner, {});
  await request('GET', '/auth/profile', owner, undefined, 401);
  await migrate();
});

test('configured reverse proxy separates signup rate limits by client IP', async () => {
  const configured = Number(process.env.TRUST_PROXY_HOPS || 0);
  assert.equal(expressApp.get('trust proxy'), configured || false);
  const original = expressApp.get('trust proxy');
  try {
    expressApp.set('trust proxy', 1);
    async function remaining(ip) {
      const response = await fetch(base + '/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
        body: JSON.stringify({ name: 'Bad', email: 'invalid', password: 'invalid' }),
      });
      assert.equal(response.status, 400);
      return Number(response.headers.get('ratelimit-remaining'));
    }
    assert.equal(await remaining('198.51.100.1'), 19);
    assert.equal(await remaining('198.51.100.1'), 18);
    assert.equal(await remaining('198.51.100.2'), 19);
  } finally {
    expressApp.set('trust proxy', original);
  }
});

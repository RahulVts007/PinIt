import { test, expect } from '@playwright/test';

test('notice dialogs survive read, live updates and polling; schedules and reminders can be edited', async ({ browser }) => {
  test.setTimeout(100000);
  const ownerContext = await browser.newContext({ timezoneId: 'UTC' });
  const studentContext = await browser.newContext({ timezoneId: 'UTC' });
  const owner = await ownerContext.newPage();
  const workspace = await studentContext.newPage();
  const saved = await studentContext.newPage();
  const suffix = Date.now();
  async function register(context, name) {
    const response = await context.request.post('/api/auth/register', {
      data: { name, email: name + suffix + '@example.com', password: 'Test-password-123' },
    });
    expect(response.status()).toBe(201);
  }
  try {
    await register(ownerContext, 'RegressionOwner');
    await register(studentContext, 'RegressionStudent');
    const created = await ownerContext.request.post('/api/organizations', { data: { name: 'Regression board' } });
    expect(created.status()).toBe(201);
    const org = (await created.json()).data;
    const joined = await studentContext.request.post('/api/organizations/join', { data: { inviteCode: org.inviteCode } });
    expect(joined.status()).toBe(201);
    async function publish(title, extra = {}) {
      const response = await ownerContext.request.post('/api/posts', {
        data: { title, organizationId: org.id, ...extra },
      });
      expect(response.status()).toBe(201);
      return (await response.json()).data;
    }
    const oldDeadline = await publish('Past deadline', { dueDate: new Date(Date.now() - 86400000).toISOString() });
    const savedNotice = await publish('Saved unread notice');
    const bookmarked = await studentContext.request.put('/api/posts/' + savedNotice.id + '/bookmark', { data: { saved: true } });
    expect(bookmarked.ok()).toBeTruthy();
    const boardUrl = '/organization/' + org.id;
    await Promise.all([workspace.goto(boardUrl), saved.goto('/saved'), owner.goto(boardUrl)]);
    const boardCard = workspace.locator('article').filter({ has: workspace.getByRole('button', { name: 'Past deadline', exact: true }) });
    const savedCard = saved.locator('article').filter({ has: saved.getByRole('button', { name: 'Saved unread notice', exact: true }) });
    async function verifyReadDialog(page, card, id, title, feedPath) {
      await expect(card.getByRole('button', { name: 'Mark as read' })).toBeVisible();
      const refreshed = page.waitForResponse((response) => response.url().includes(feedPath) && response.ok());
      const marked = page.waitForResponse((response) => response.url().endsWith('/posts/' + id + '/read') && response.ok());
      await card.getByRole('button', { name: title, exact: true }).click();
      await marked;
      await refreshed;
      await expect(card.locator('[title="Read"]')).toHaveCount(1);
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('dialog').getByRole('heading', { name: title })).toBeVisible();
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
    await verifyReadDialog(workspace, boardCard, oldDeadline.id, 'Past deadline', '/api/posts/organization/');
    await verifyReadDialog(saved, savedCard, savedNotice.id, 'Saved unread notice', '/api/posts/search');
    await boardCard.getByRole('button', { name: 'Set reminder' }).click();
    await savedCard.getByRole('button', { name: 'Set reminder' }).click();
    const boardDate = workspace.getByLabel('Remind me at');
    const savedDate = saved.getByLabel('Remind me at');
    const originalValue = await boardDate.inputValue();
    expect(new Date(originalValue).getTime()).toBeGreaterThan(Date.now());
    expect(new Date(await savedDate.inputValue()).getTime()).toBeGreaterThan(Date.now());
    const chosen = new Date(Date.now() + 7200000).toISOString().slice(0, 16);
    await savedDate.fill(chosen);
    const feedResponse = (page, path, timeout = 10000) =>
      page.waitForResponse((response) => response.url().includes(path) && response.ok(), { timeout });
    const live = Promise.all([feedResponse(workspace, '/api/posts/organization/'), feedResponse(saved, '/api/posts/search')]);
    await publish('Another user published');
    await live;
    await expect(workspace.getByRole('button', { name: 'Another user published', exact: true })).toBeAttached();
    await expect(boardDate).toHaveValue(originalValue);
    await expect(savedDate).toHaveValue(chosen);
    // No more mutations: wait for the actual 30-second polling refresh on both pages.
    await Promise.all([feedResponse(workspace, '/api/posts/organization/', 35000), feedResponse(saved, '/api/posts/search', 35000)]);
    await expect(workspace.getByRole('dialog')).toBeVisible();
    await expect(saved.getByRole('dialog')).toBeVisible();
    await expect(boardDate).toHaveValue(originalValue);
    await expect(savedDate).toHaveValue(chosen);
    const reminderCreated = workspace.waitForResponse((r) => r.url().endsWith('/api/reminders') && r.request().method() === 'POST');
    await workspace.getByRole('button', { name: 'Save reminder' }).click();
    expect((await reminderCreated).status()).toBe(201);
    await expect(workspace.getByRole('dialog')).toHaveCount(0);
    await saved.getByRole('button', { name: 'Close', exact: true }).click();

    const scheduled = await publish('Scheduled edit', { publishAt: new Date(Date.now() + 3600000).toISOString() });
    await owner.getByLabel('Include scheduled / expired').check();
    const scheduledCard = owner.locator('article').filter({ has: owner.getByRole('button', { name: 'Scheduled edit', exact: true }) });
    await scheduledCard.getByRole('button', { name: 'Edit notice' }).click();
    const schedule = owner.getByLabel(/Schedule publication/);
    expect(await schedule.inputValue()).not.toBe('');
    const updated = new Date(Date.now() + 10800000).toISOString().slice(0, 16);
    await schedule.fill(updated);
    const edited = owner.waitForResponse((r) => r.url().endsWith('/api/posts/' + scheduled.id) && r.request().method() === 'PATCH');
    await owner.getByRole('button', { name: 'Save changes' }).click();
    expect((await edited).status()).toBe(200);
    await expect(owner.getByRole('dialog')).toHaveCount(0);
    const stored = await ownerContext.request.get('/api/posts/' + scheduled.id);
    expect((await stored.json()).data.publishAt).toBe(new Date(updated).toISOString());
    await scheduledCard.getByRole('button', { name: 'Edit notice' }).click();
    await expect(schedule).toHaveValue(updated);
    await owner.getByRole('button', { name: 'Close', exact: true }).click();
  } finally {
    await ownerContext.close();
    await studentContext.close();
  }
});

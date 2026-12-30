import { test, expect } from '@playwright/test';

test('owner and student use the notice board end to end', async ({ browser }, testInfo) => {
  const suffix = Date.now();
  const ownerContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  const student = await studentContext.newPage();
  const errors = [];
  for (const page of [owner, student]) page.on('pageerror', (error) => errors.push(error.message));
  async function register(page, name) {
    await page.goto('/register');
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Email', { exact: true }).fill(name.toLowerCase() + suffix + '@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Test-password-123');
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  }
  await register(owner, 'Owner');
  await owner.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await owner.getByLabel('Workspace name').fill('Engineering College');
  await owner.getByLabel('Description', { exact: true }).fill('Campus notice board');
  await owner.getByRole('dialog').getByRole('button', { name: 'Create workspace' }).click();
  await expect(owner.getByRole('heading', { name: 'Engineering College' })).toBeVisible();
  await owner.getByRole('button', { name: 'Settings', exact: true }).click();
  const invite = await owner.getByLabel('Invite code').inputValue();
  await register(student, 'Student');
  await student.getByRole('button', { name: 'Join workspace', exact: true }).first().click();
  await student.getByLabel('Invite code').fill(invite);
  await student.getByRole('dialog').getByRole('button', { name: 'Join workspace' }).click();
  await expect(student.getByRole('heading', { name: 'Engineering College' })).toBeVisible();
  await expect(student.getByRole('button', { name: 'New notice' })).toHaveCount(0);
  await student.getByRole('button', { name: 'Members', exact: true }).click();
  await student.getByRole('button', { name: 'Request publisher access' }).click();
  await owner.getByRole('button', { name: 'Members', exact: true }).click();
  await owner.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(student.getByRole('button', { name: 'New notice' })).toBeVisible();
  await owner.getByRole('button', { name: 'Notices', exact: true }).click();
  await owner.getByRole('button', { name: 'New notice' }).click();
  await owner.getByLabel('Title', { exact: true }).fill('Exam schedule');
  await owner.getByLabel('Description', { exact: true }).fill('The exam schedule is ready.');
  await owner
    .getByRole('dialog')
    .getByRole('combobox', { name: 'Category', exact: true })
    .selectOption('exam');
  await owner
    .getByRole('dialog')
    .getByRole('combobox', { name: 'Priority', exact: true })
    .selectOption('urgent');
  await owner.getByLabel('Tags (comma separated)').fill('semester, test');
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
  await owner.getByLabel('Deadline', { exact: true }).fill(date);
  await owner.getByLabel('Pin notice to the top').check();
  await owner.getByLabel(/Attachment \(PDF/).setInputFiles({
    name: 'test.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\nTest fixture'),
  });
  await owner.getByRole('button', { name: 'Publish / schedule notice' }).click();
  await expect(owner.getByRole('button', { name: 'Exam schedule', exact: true })).toBeVisible();
  await expect(owner.getByRole('link', { name: 'test.pdf' })).toBeVisible();
  await student.getByRole('button', { name: 'Notices', exact: true }).click();
  await expect(student.getByRole('button', { name: 'Exam schedule', exact: true })).toBeVisible();
  await student.getByRole('textbox', { name: 'Search notices' }).fill('semester');
  await expect(student.getByRole('button', { name: 'Exam schedule', exact: true })).toBeVisible();
  await student.getByRole('button', { name: 'Bookmark notice' }).click();
  await student.getByRole('link', { name: 'Saved notices' }).click();
  await expect(student.getByRole('button', { name: 'Exam schedule', exact: true })).toBeVisible();
  await student.getByRole('button', { name: 'Mark as read' }).click();
  await student.getByRole('button', { name: 'Set reminder' }).click();
  await student.getByRole('button', { name: 'Save reminder' }).click();
  await student.getByRole('link', { name: 'Deadlines & reminders' }).click();
  await expect(student.getByText('Personal reminders', { exact: true })).toBeVisible();
  await expect(student.getByRole('button', { name: 'Complete reminder' })).toBeVisible();
  await student.getByRole('button', { name: 'Complete reminder' }).click();
  await expect(student.getByRole('button', { name: 'Reopen reminder' })).toBeVisible();
  await student
    .getByRole('link', { name: /^Notifications/ })
    .first()
    .click();
  await expect(student.getByText('New notice: Exam schedule')).toBeVisible();
  await student.getByRole('button', { name: 'Mark all read' }).click();
  await expect(student.getByText('0 unread updates')).toBeVisible();
  await student.getByRole('link', { name: 'Profile', exact: true }).click();
  await student.getByLabel('Name', { exact: true }).fill('Updated Student');
  await student.getByRole('button', { name: 'Save profile' }).click();
  await expect(student.getByText('Updated Student', { exact: true })).toBeVisible();
  await owner.getByRole('button', { name: 'Edit notice' }).click();
  await owner.getByLabel('Title', { exact: true }).fill('Revised exam schedule');
  await owner.getByRole('button', { name: 'Save changes' }).click();
  await expect(owner.getByRole('button', { name: 'Revised exam schedule', exact: true })).toBeVisible();
  await owner.reload();
  await expect(owner.getByRole('button', { name: 'Revised exam schedule', exact: true })).toBeVisible();
  await owner.screenshot({ path: testInfo.outputPath('desktop-board.png'), fullPage: true });
  await owner.getByRole('button', { name: 'Dark mode' }).click();
  await expect(owner.locator('html')).toHaveClass(/dark/);
  await owner.getByRole('button', { name: 'Light mode' }).click();
  await owner.setViewportSize({ width: 390, height: 844 });
  await owner.getByRole('button', { name: 'Open menu' }).click();
  await expect(owner.getByRole('link', { name: 'Saved notices' })).toBeVisible();
  await owner.getByRole('link', { name: 'Saved notices' }).click();
  await expect(owner.getByRole('heading', { name: 'Saved notices' })).toBeVisible();
  await owner.screenshot({ path: testInfo.outputPath('mobile-saved.png'), fullPage: true });
  await owner.getByRole('button', { name: 'Open menu' }).click();
  await owner.getByRole('button', { name: 'Sign out' }).click();
  await expect(owner.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  assertNoErrors(errors);
  await ownerContext.close();
  await studentContext.close();
});
function assertNoErrors(errors) {
  expect(errors).toEqual([]);
}

test('invitation links, account security and workspace settings', async ({ browser }) => {
  const suffix = Date.now();
  const context = await browser.newContext();
  const otherContext = await browser.newContext();
  const owner = await context.newPage();
  const member = await otherContext.newPage();
  await owner.goto('/register');
  await owner.getByLabel('Name', { exact: true }).fill('Settings Owner');
  await owner.getByLabel('Email', { exact: true }).fill('settings' + suffix + '@example.com');
  await owner.getByLabel('Password', { exact: true }).fill('Start-password-123');
  await owner.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(owner.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await owner.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await owner.getByLabel('Workspace name').fill('Settings workspace');
  await owner.getByRole('dialog').getByRole('button', { name: 'Create workspace' }).click();
  await expect(owner.getByRole('heading', { name: 'Settings workspace' })).toBeVisible();
  await owner.getByRole('button', { name: 'Settings', exact: true }).click();
  const invite = await owner.getByLabel('Invite code').inputValue();
  await member.goto('/join/' + invite);
  await expect(member.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await member.getByRole('link', { name: 'Create an account' }).click();
  await member.getByLabel('Name', { exact: true }).fill('Link Member');
  await member.getByLabel('Email', { exact: true }).fill('link' + suffix + '@example.com');
  await member.getByLabel('Password', { exact: true }).fill('Start-password-123');
  await member.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(member.getByRole('heading', { name: 'Join workspace' })).toBeVisible();
  await member.getByRole('button', { name: 'Accept invite' }).click();
  await expect(member.getByRole('heading', { name: 'Settings workspace' })).toBeVisible();
  await owner.getByLabel('Name', { exact: true }).fill('Updated workspace');
  await owner.getByRole('button', { name: 'Save settings' }).click();
  await expect(owner.getByRole('heading', { name: 'Updated workspace' })).toBeVisible();
  owner.once('dialog', (d) => d.accept());
  await owner.getByRole('button', { name: 'Regenerate code' }).click();
  await expect(owner.getByLabel('Invite code')).not.toHaveValue(invite);
  await owner.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(owner.getByText('Regenerated invitation', { exact: true })).toBeVisible();
  await member.getByRole('link', { name: 'Profile', exact: true }).click();
  await member.getByLabel('Current password').fill('Start-password-123');
  await member.getByLabel('New password', { exact: true }).fill('Changed-password-123');
  await member.getByLabel('Confirm password').fill('Changed-password-123');
  await member.getByRole('button', { name: 'Change password' }).click();
  await expect(member.getByText('Password changed', { exact: true })).toBeVisible();
  await member.getByRole('button', { name: 'Sign out' }).click();
  await member.getByLabel('Email', { exact: true }).fill('link' + suffix + '@example.com');
  await member.getByLabel('Password', { exact: true }).fill('Changed-password-123');
  await member.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(member.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await owner.getByRole('button', { name: 'Members', exact: true }).click();
  owner.once('dialog', (d) => d.accept());
  await owner.getByRole('button', { name: 'Transfer ownership' }).click();
  await expect(owner.getByText('admin', { exact: true }).first()).toBeVisible();
  await member.getByRole('link', { name: /Updated workspace/ }).click();
  await member.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(member.getByRole('button', { name: 'Delete workspace' })).toBeVisible();
  member.once('dialog', (d) => d.accept());
  await member.getByRole('button', { name: 'Delete workspace' }).click();
  await expect(member.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await context.close();
  await otherContext.close();
});

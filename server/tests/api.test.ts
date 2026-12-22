import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../index.js';
import { hashPassword, verifyPassword } from '../utils/authCrypto.js';
import { addDays, computeLoanStatus, getTodayJakarta, maskBorrowerName } from '../utils/loanStatus.js';

describe('Crypto & Loan Date Utilities', () => {
  it('hashes and verifies password with scrypt', () => {
    const hash = hashPassword('Rahasia123!');
    assert.ok(hash.startsWith('scrypt:'));
    assert.equal(verifyPassword('Rahasia123!', hash), true);
    assert.equal(verifyPassword('SalahBanget', hash), false);
  });

  it('computes live OVERDUE, due today, and remaining days', () => {
    const today = '2026-12-21';
    const overdue = computeLoanStatus({ status: 'ACTIVE', dueDate: '2026-12-18' }, today);
    assert.equal(overdue.effectiveStatus, 'OVERDUE');
    assert.equal(overdue.isOverdue, true);
    assert.equal(overdue.overdueDays, 3);
    assert.equal(overdue.dueLabel, 'Terlambat 3 hari');

    const dueToday = computeLoanStatus({ status: 'ACTIVE', dueDate: today }, today);
    assert.equal(dueToday.effectiveStatus, 'ACTIVE');
    assert.equal(dueToday.dueLabel, 'Jatuh tempo hari ini');

    const future = computeLoanStatus({ status: 'ACTIVE', dueDate: '2026-12-26' }, today);
    assert.equal(future.daysRemaining, 5);
    assert.equal(future.dueLabel, 'Kembali dalam 5 hari');
  });

  it('masks borrower name for public live view', () => {
    assert.equal(maskBorrowerName('Budi Santoso'), 'B*** S***');
    assert.equal(maskBorrowerName('Rina'), 'R***');
  });
});

describe('PustakaShelf API Integration', () => {
  let tempDir = '';
  let dbFile = '';
  let server: http.Server;
  let baseUrl = '';
  let adminToken = '';
  let memberToken = '';
  let createdLoanId = '';
  let createdBookId = '';

  async function api(
    urlPath: string,
    options: { method?: string; body?: unknown; token?: string } = {}
  ) {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.token) {
      headers['Authorization'] = `Bearer ${options.token}`;
    }
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pustakashelf-test-'));
    dbFile = path.join(tempDir, 'db.json');
    const { app } = createApp(dbFile);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('serves health, genres, and books without leaking secrets', async () => {
    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.status, 'ok');

    const live = await api('/api/loans/live');
    assert.equal(live.status, 200);
    const items = live.json.items as Array<Record<string, unknown>>;
    assert.ok(items.length >= 1);
    for (const item of items) {
      assert.equal('nimNik' in item, false);
      assert.equal('passwordHash' in item, false);
      assert.ok(typeof item.borrowerMasked === 'string');
    }
  });

  it('registers a new member, blocks admin routes, and logs in admin', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Tes Mahasiswa',
        email: 'tes.mhs@kampus.ac.id',
        password: 'Password123',
        nimNik: '230101999',
        phone: '081234560000',
      },
    });
    assert.equal(reg.status, 201);
    memberToken = String(reg.json.token);

    const denied = await api('/api/admin/overview', { token: memberToken });
    assert.equal(denied.status, 403);

    const unauth = await api('/api/admin/overview');
    assert.equal(unauth.status, 401);

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@pustakashelf.id', password: 'Admin123!' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = String(adminLogin.json.token);
  });

  it('runs complete loan lifecycle: request -> approve -> live -> return', async () => {
    const today = getTodayJakarta();
    const beforeBook = await api('/api/books/b-002');
    const initialAvail = Number((beforeBook.json.book as Record<string, unknown>).availableCopies);

    const create = await api('/api/loans', {
      method: 'POST',
      token: memberToken,
      body: {
        bookId: 'b-002',
        borrowDate: today,
        dueDate: addDays(today, 5),
      },
    });
    assert.equal(create.status, 201);
    const loan = create.json.loan as Record<string, unknown>;
    createdLoanId = String(loan.id);
    assert.ok(String(loan.orderCode).startsWith('PRP-'));
    assert.equal(loan.effectiveStatus, 'PENDING');

    const approve = await api(`/api/admin/loans/${createdLoanId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'approve', adminNote: 'Siap diambil' },
    });
    assert.equal(approve.status, 200);

    const doubleApprove = await api(`/api/admin/loans/${createdLoanId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'approve' },
    });
    assert.equal(doubleApprove.status, 409);

    const afterApprove = await api('/api/books/b-002');
    assert.equal(
      Number((afterApprove.json.book as Record<string, unknown>).availableCopies),
      initialAvail - 1
    );

    const live = await api('/api/loans/live');
    const liveIds = (live.json.items as Array<Record<string, unknown>>).map((i) => i.id);
    assert.ok(liveIds.includes(createdLoanId));

    const invalidDue = await api(`/api/admin/loans/${createdLoanId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        action: 'update',
        dueDate: addDays(today, -1),
      },
    });
    assert.equal(invalidDue.status, 400);

    const updateDue = await api(`/api/admin/loans/${createdLoanId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        action: 'update',
        borrowDate: addDays(today, -5),
        dueDate: addDays(today, -1),
      },
    });
    assert.equal(updateDue.status, 200);
    assert.equal(
      (updateDue.json.loan as Record<string, unknown>).effectiveStatus,
      'OVERDUE'
    );

    const ret = await api(`/api/admin/loans/${createdLoanId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'return' },
    });
    assert.equal(ret.status, 200);

    const afterReturn = await api('/api/books/b-002');
    assert.equal(
      Number((afterReturn.json.book as Record<string, unknown>).availableCopies),
      initialAvail
    );
  });

  it('handles Admin book CRUD and blocks deleting books with active loans', async () => {
    const blockedDelete = await api('/api/admin/books/b-001', {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(blockedDelete.status, 409);

    const created = await api('/api/admin/books', {
      method: 'POST',
      token: adminToken,
      body: {
        genreId: 'g-teknologi',
        title: 'Uji Coba Arsitektur Web',
        author: 'Tim Pengembang',
        isbn: '978-602-000-001-1',
        publisher: 'Pustaka Uji',
        publishedYear: 2026,
        pages: 210,
        language: 'Indonesia',
        synopsis: 'Buku pengujian untuk memvalidasi operasi CRUD admin pada database JSON.',
        coverUrl: '/covers/clean-code.jpg',
        spineColor: '#1E3A8A',
        backColor: '#0F172A',
        totalCopies: 2,
        isFeaturedShelf: false,
      },
    });
    assert.equal(created.status, 201);
    createdBookId = String((created.json.book as Record<string, unknown>).id);

    const patched = await api(`/api/admin/books/${createdBookId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { title: 'Uji Coba Arsitektur Web Edisi 2', totalCopies: 4 },
    });
    assert.equal(patched.status, 200);
    assert.equal((patched.json.book as Record<string, unknown>).availableCopies, 4);

    const deleted = await api(`/api/admin/books/${createdBookId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleted.status, 200);
  });

  it('survives parallel concurrent mutations without corrupting db.json', async () => {
    const today = getTodayJakarta();
    const bookIds = ['b-003', 'b-004', 'b-007', 'b-008'];
    const requests = bookIds.map((bookId, idx) =>
      api('/api/auth/register', {
        method: 'POST',
        body: {
          name: `Paralel User ${idx}`,
          email: `paralel${idx}@kampus.ac.id`,
          password: 'Password123',
          nimNik: `2401000${idx}1`,
        },
      }).then((res) =>
        api('/api/loans', {
          method: 'POST',
          token: String(res.json.token),
          body: { bookId, borrowDate: today, dueDate: addDays(today, 3) },
        })
      )
    );

    const results = await Promise.all(requests);
    for (const r of results) {
      assert.equal(r.status, 201);
    }
    const raw = fs.readFileSync(dbFile, 'utf-8');
    const parsed = JSON.parse(raw) as { loans: unknown[] };
    assert.ok(parsed.loans.length >= 10);
  });

  it('supports full Admin CRUD for User and Delete for Loan (restoring stock)', async () => {
    const usersList = await api('/api/admin/users', { token: adminToken });
    assert.equal(usersList.status, 200);
    const list = usersList.json.users as Array<Record<string, unknown>>;
    assert.ok(list.length >= 3);
    assert.equal('passwordHash' in list[0], false);

    const newUser = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Pengguna CRUD',
        email: 'crud.user@kampus.ac.id',
        password: 'Password123',
        nimNik: '250101001',
        phone: '081299990001',
        role: 'member',
      },
    });
    assert.equal(newUser.status, 201);
    const newUserId = String((newUser.json.user as Record<string, unknown>).id);

    const updUser = await api(`/api/admin/users/${newUserId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { name: 'Pengguna CRUD Edit', phone: '081299990002' },
    });
    assert.equal(updUser.status, 200);
    assert.equal(
      (updUser.json.user as Record<string, unknown>).name,
      'Pengguna CRUD Edit'
    );

    const userLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'crud.user@kampus.ac.id', password: 'Password123' },
    });
    assert.equal(userLogin.status, 200);
    const uToken = String(userLogin.json.token);

    const today = getTodayJakarta();
    const bookBefore = await api('/api/books/b-006');
    const availBefore = Number((bookBefore.json.book as Record<string, unknown>).availableCopies);

    const createdLoan = await api('/api/loans', {
      method: 'POST',
      token: uToken,
      body: { bookId: 'b-006', borrowDate: today, dueDate: addDays(today, 4) },
    });
    assert.equal(createdLoan.status, 201);
    const tmpLoanId = String((createdLoan.json.loan as Record<string, unknown>).id);

    const appLoan = await api(`/api/admin/loans/${tmpLoanId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'approve' },
    });
    assert.equal(appLoan.status, 200);

    const blockedDelUser = await api(`/api/admin/users/${newUserId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(blockedDelUser.status, 409);

    const delLoan = await api(`/api/admin/loans/${tmpLoanId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delLoan.status, 200);

    const bookAfter = await api('/api/books/b-006');
    assert.equal(
      Number((bookAfter.json.book as Record<string, unknown>).availableCopies),
      availBefore
    );

    const delUser = await api(`/api/admin/users/${newUserId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delUser.status, 200);
  });
});

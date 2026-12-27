// Security tests: role limits, center isolation, parent isolation, input safety and login rate limit.
// They use their own database (aponiq_test_sec) and never touch demo data.
// Run from the server folder with: npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.MONGO_URI = process.env.TEST_SEC_MONGO_URI || "mongodb://127.0.0.1:27017/aponiq_test_sec";
process.env.JWT_SECRET = "test-secret";
process.env.JWT_EXPIRES_IN = "1d";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.NODE_ENV = "test";

const { default: app } = await import("../app.js");
const { default: Center } = await import("../models/Center.js");
const { default: User } = await import("../models/User.js");
const { default: Student } = await import("../models/Student.js");
const { default: Batch } = await import("../models/Batch.js");
const { default: Enrollment } = await import("../models/Enrollment.js");
const { default: Fee } = await import("../models/Fee.js");
const { default: Attendance } = await import("../models/Attendance.js");
const { default: Exam } = await import("../models/Exam.js");
const { default: Announcement } = await import("../models/Announcement.js");
const { default: Message } = await import("../models/Message.js");
const { signToken } = await import("../utils/generateToken.js");

let server;
let base;
const db = {};

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();

  const paidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  db.centerA = await Center.create({ name: "Center A", status: "active", plan: "pro", subscriptionEndsAt: paidUntil });
  db.centerB = await Center.create({ name: "Center B", status: "active", plan: "pro", subscriptionEndsAt: paidUntil });
  db.centerPending = await Center.create({ name: "Pending Center", status: "pending", plan: "basic" });

  const mk = (name, phone, role, center) =>
    User.create({ name, phone, role, center: center._id, password: "secret123" });

  db.adminA = await mk("Admin A", "02000000001", "admin", db.centerA);
  db.adminB = await mk("Admin B", "02000000002", "admin", db.centerB);
  db.teacherA = await mk("Teacher A", "02000000003", "teacher", db.centerA);
  db.teacherA2 = await mk("Teacher A2", "02000000004", "teacher", db.centerA);
  db.parentA = await mk("Parent A", "02000000005", "parent", db.centerA);
  db.parentA2 = await mk("Parent A2", "02000000006", "parent", db.centerA);
  db.teacherB = await mk("Teacher B", "02000000007", "teacher", db.centerB);
  db.parentB = await mk("Parent B", "02000000008", "parent", db.centerB);
  db.pendingAdmin = await mk("Pending Admin", "02000000009", "admin", db.centerPending);
  db.superadmin = await User.create({
    name: "Owner",
    phone: "02000000010",
    role: "superadmin",
    password: "secret123",
  });

  db.batchA = await Batch.create({ center: db.centerA._id, name: "A Math", teacher: db.teacherA._id, monthlyFee: 500 });
  db.batchB = await Batch.create({ center: db.centerB._id, name: "B Math", teacher: db.teacherB._id, monthlyFee: 700 });

  db.studentA1 = await Student.create({
    center: db.centerA._id,
    studentId: "STU-0001",
    name: "Child A1",
    parents: [db.parentA._id],
  });
  db.studentB1 = await Student.create({
    center: db.centerB._id,
    studentId: "STU-0001",
    name: "Child B1",
    parents: [db.parentB._id],
  });

  db.enrollA = await Enrollment.create({
    center: db.centerA._id,
    student: db.studentA1._id,
    batch: db.batchA._id,
    roll: 1,
    monthlyFee: 500,
  });
  await Enrollment.create({
    center: db.centerB._id,
    student: db.studentB1._id,
    batch: db.batchB._id,
    roll: 1,
    monthlyFee: 700,
  });

  db.feeA = await Fee.create({
    center: db.centerA._id,
    student: db.studentA1._id,
    batch: db.batchA._id,
    enrollment: db.enrollA._id,
    month: "2026-12",
    amount: 500,
    paid: 200,
    status: "partial",
    payments: [{ amount: 200, method: "cash", receivedBy: db.adminA._id }],
  });

  db.examA = await Exam.create({
    center: db.centerA._id,
    batch: db.batchA._id,
    name: "Mid term",
    date: "2026-12-10",
    totalMarks: 100,
    results: [{ student: db.studentA1._id, marks: 80, absent: false }],
  });

  await Attendance.create({
    center: db.centerA._id,
    batch: db.batchA._id,
    date: "2026-12-10",
    markedBy: db.teacherA._id,
    records: [{ student: db.studentA1._id, status: "present" }],
  });

  db.announcementA = await Announcement.create({
    center: db.centerA._id,
    title: "A notice",
    body: "Only for center A",
    audience: "all",
    createdBy: db.adminA._id,
  });

  db.messageA = await Message.create({
    center: db.centerA._id,
    parent: db.parentA._id,
    sender: db.adminA._id,
    senderRole: "admin",
    body: "Private message for parent A",
    readByAdmin: true,
  });

  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((r) => server.close(r));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function api(method, path, user, body) {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${signToken(user._id)}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    // empty body
  }
  return { status: res.status, data };
}

test("no protected route works without a login token", async () => {
  const routes = [
    ["GET", "/api/auth/me"],
    ["PATCH", "/api/auth/me"],
    ["POST", "/api/auth/change-password"],
    ["GET", "/api/students"],
    ["POST", "/api/students"],
    ["GET", "/api/students/my"],
    ["GET", "/api/batches"],
    ["POST", "/api/batches"],
    ["GET", "/api/attendance?batchId=x&date=2026-12-10"],
    ["POST", "/api/attendance"],
    ["GET", "/api/teacher-attendance"],
    ["GET", "/api/fees"],
    ["POST", "/api/fees/generate"],
    ["GET", "/api/fees/reminders"],
    ["POST", "/api/fees/reminders/send"],
    ["GET", "/api/expenses?month=2026-12"],
    ["POST", "/api/expenses"],
    ["GET", "/api/backup"],
    ["POST", "/api/backup/restore"],
    ["POST", "/api/users/000000000000000000000000/login-link"],
    ["GET", "/api/announcements"],
    ["POST", "/api/announcements"],
    ["GET", "/api/exams"],
    ["GET", "/api/messages/unread"],
    ["GET", "/api/messages/threads"],
    ["GET", "/api/messages/thread/me"],
    ["POST", "/api/messages"],
    ["GET", "/api/reports"],
    ["GET", "/api/center"],
    ["PATCH", "/api/center"],
    ["GET", "/api/users"],
    ["GET", "/api/dashboard/admin"],
    ["GET", "/api/superadmin/centers"],
  ];

  for (const [method, path] of routes) {
    const r = await api(method, path, null, method === "GET" ? undefined : {});
    assert.equal(r.status, 401, `${method} ${path} must need a login`);
  }
});

test("each role is blocked from the work of other roles", async () => {
  const cases = [
    // Parent cannot use admin or teacher routes
    ["GET", "/api/students", db.parentA, 403],
    ["POST", "/api/students", db.parentA, 403],
    ["GET", "/api/fees", db.parentA, 403],
    ["POST", "/api/fees/generate", db.parentA, 403],
    ["POST", `/api/fees/${db.feeA._id}/pay`, db.parentA, 403],
    ["GET", "/api/fees/reminders", db.parentA, 403],
    ["POST", "/api/fees/reminders/send", db.parentA, {}, 403],
    ["GET", "/api/expenses?month=2026-12", db.parentA, 403],
    ["POST", "/api/expenses", db.parentA, {}, 403],
    ["GET", "/api/backup", db.parentA, 403],
    ["POST", "/api/backup/restore", db.parentA, {}, 403],
    ["POST", `/api/users/${db.parentA._id}/login-link`, db.parentA, 403],
    ["GET", "/api/batches", db.parentA, 403],
    ["GET", "/api/users", db.parentA, 403],
    ["POST", "/api/announcements", db.parentA, 403],
    ["GET", "/api/messages/threads", db.parentA, 403],
    ["GET", "/api/teacher-attendance", db.parentA, 403],
    ["GET", "/api/dashboard/admin", db.parentA, 403],
    ["GET", "/api/reports", db.parentA, 403],
    ["GET", "/api/superadmin/centers", db.parentA, 403],
    ["POST", "/api/attendance", db.parentA, { batchId: db.batchA._id, date: "2026-12-11", records: [] }, 403],

    // Teacher cannot use admin routes
    ["GET", "/api/students", db.teacherA, 403],
    ["POST", "/api/students", db.teacherA, 403],
    ["GET", "/api/fees", db.teacherA, 403],
    ["POST", `/api/fees/${db.feeA._id}/pay`, db.teacherA, 403],
    ["GET", "/api/fees/reminders", db.teacherA, 403],
    ["POST", "/api/fees/reminders/send", db.teacherA, {}, 403],
    ["POST", "/api/expenses", db.teacherA, { month: "2026-12", title: "x", amount: 5 }, 403],
    ["GET", "/api/backup", db.teacherA, 403],
    ["POST", "/api/backup/restore", db.teacherA, {}, 403],
    ["POST", `/api/users/${db.parentA._id}/login-link`, db.teacherA, 403],
    ["GET", "/api/users", db.teacherA, 403],
    ["POST", "/api/announcements", db.teacherA, 403],
    ["GET", "/api/dashboard/admin", db.teacherA, 403],
    ["GET", "/api/reports", db.teacherA, 403],
    ["GET", "/api/center", db.teacherA, 403],
    ["PATCH", "/api/center", db.teacherA, { name: "Hacked" }, 403],
    ["GET", "/api/messages/threads", db.teacherA, 403],
    ["GET", "/api/teacher-attendance", db.teacherA, 403],
    ["GET", "/api/superadmin/centers", db.teacherA, 403],

    // Admin cannot take or read student attendance, or use superadmin routes
    ["POST", "/api/attendance", db.adminA, { batchId: db.batchA._id, date: "2026-12-11", records: [] }, 403],
    ["GET", "/api/attendance?batchId=" + db.batchA._id + "&date=2026-12-10", db.adminA, 403],
    ["GET", `/api/attendance/student/${db.studentA1._id}`, db.adminA, 403],
    ["GET", "/api/superadmin/centers", db.adminA, 403],
    ["GET", "/api/students/my", db.adminA, 403],
    ["GET", "/api/dashboard/teacher", db.adminA, 403],
  ];

  for (const [method, path, user, body, want] of cases) {
    const r = await api(method, path, user, typeof body === "number" ? undefined : body);
    assert.equal(r.status, want ?? body, `${user.name} ${method} ${path}`);
  }

  // A second teacher in the same center cannot open or mark a batch they do not teach
  assert.equal((await api("GET", `/api/batches/${db.batchA._id}`, db.teacherA2)).status, 403);
  assert.equal((await api("GET", `/api/batches/${db.batchA._id}/students`, db.teacherA2)).status, 403);
  assert.equal(
    (
      await api("POST", "/api/attendance", db.teacherA2, {
        batchId: db.batchA._id,
        date: "2026-12-11",
        records: [{ studentId: db.studentA1._id, status: "present" }],
      })
    ).status,
    403
  );

  // Superadmin can list centers but has no center data access here
  assert.equal((await api("GET", "/api/superadmin/centers", db.superadmin)).status, 200);
});

test("an admin of another center cannot read, change or delete this center's data", async () => {
  const b = db.adminB;

  // Students
  assert.equal((await api("GET", `/api/students/${db.studentA1._id}`, b)).status, 404);
  assert.equal((await api("PATCH", `/api/students/${db.studentA1._id}`, b, { name: "Changed" })).status, 404);
  assert.equal((await api("DELETE", `/api/students/${db.studentA1._id}`, b)).status, 404);
  assert.equal((await Student.findById(db.studentA1._id)).name, "Child A1");
  const list = await api("GET", "/api/students", b);
  assert.equal(list.data.students.some((s) => String(s._id) === String(db.studentA1._id)), false);

  // Batches
  assert.equal((await api("GET", `/api/batches/${db.batchA._id}`, b)).status, 404);
  assert.equal((await api("PATCH", `/api/batches/${db.batchA._id}`, b, { name: "Changed" })).status, 404);
  assert.equal((await api("POST", `/api/batches/${db.batchA._id}/enroll`, b, { studentId: db.studentB1._id })).status, 404);
  assert.equal((await api("GET", `/api/batches/${db.batchA._id}/students`, b)).status, 404);
  assert.equal((await api("GET", "/api/batches", db.teacherB)).data.batches.some((x) => x.name === "A Math"), false);

  // Fees, reminders and expenses
  assert.equal((await api("POST", `/api/fees/${db.feeA._id}/pay`, b, { amount: 100 })).status, 404);
  assert.equal((await api("GET", `/api/fees/${db.feeA._id}/receipt`, b)).status, 404);
  assert.equal((await api("GET", "/api/fees?month=2026-12", b)).data.count, 0);
  assert.equal((await Fee.findById(db.feeA._id)).paid, 200);
  assert.equal((await api("GET", "/api/fees/reminders", b)).data.count, 0);
  assert.equal((await api("POST", "/api/expenses", b, { month: "2026-12", title: "Mine", amount: 10 })).status, 201);
  assert.equal((await api("GET", "/api/expenses?month=2026-12", db.adminA)).data.count, 0);

  // Backups and sign-in links
  assert.equal((await api("POST", `/api/users/${db.parentA._id}/login-link`, b)).status, 404);
  const backupB = await api("GET", "/api/backup", b);
  assert.equal(backupB.data.data.students.some((s) => s.name === "Child A1"), false);
  const stolen = await api("POST", "/api/backup/restore", b, { ...backupB.data, centerId: String(db.centerA._id) });
  assert.equal(stolen.status, 400);
  assert.equal(await Student.findById(db.studentA1._id).then(Boolean), true);

  // Exams and attendance
  assert.equal((await api("GET", `/api/exams/${db.examA._id}`, b)).status, 404);
  assert.equal((await api("PUT", `/api/exams/${db.examA._id}/results`, b, { results: [] })).status, 404);
  assert.equal((await api("DELETE", `/api/exams/${db.examA._id}`, b)).status, 404);
  assert.equal(await Exam.findById(db.examA._id).then(Boolean), true);
  assert.equal((await api("GET", `/api/exams/student/${db.studentA1._id}`, b)).status, 404);

  // Announcements
  assert.equal((await api("DELETE", `/api/announcements/${db.announcementA._id}`, b)).status, 404);
  assert.equal(await Announcement.findById(db.announcementA._id).then(Boolean), true);
  const feed = await api("GET", "/api/announcements", b);
  assert.equal(feed.data.announcements.length, 0);

  // Messages: cannot read or write center A's parent thread
  assert.equal((await api("GET", `/api/messages/thread/${db.parentA._id}`, b)).status, 404);
  assert.equal((await api("POST", "/api/messages", b, { parentId: db.parentA._id, body: "Hi" })).status, 404);
  const threads = await api("GET", "/api/messages/threads", b);
  assert.equal(threads.data.threads.some((t) => String(t.parent._id) === String(db.parentA._id)), false);

  // Users and center details stay inside each center
  const users = await api("GET", "/api/users", b);
  assert.equal(users.data.users.some((u) => u.phone === db.parentA.phone), false);
  assert.equal((await api("GET", "/api/center", b)).data.center.name, "Center B");

  // Reports cover only the caller's center
  const report = await api("GET", "/api/reports?month=2026-12", b);
  assert.equal(report.data.fees.billed, 0);
  assert.equal(report.data.profit.expenses, 10);
  assert.equal(report.data.batches.every((x) => x.name !== "A Math"), true);
});

test("a parent sees only their own child", async () => {
  const other = db.parentA2;
  assert.equal((await api("GET", `/api/attendance/student/${db.studentA1._id}`, other)).status, 403);
  assert.equal((await api("GET", `/api/fees/student/${db.studentA1._id}`, other)).status, 403);
  assert.equal((await api("GET", `/api/exams/student/${db.studentA1._id}`, other)).status, 403);

  // Parent B (another center) cannot read center A's child either
  assert.equal((await api("GET", `/api/fees/student/${db.studentA1._id}`, db.parentB)).status, 404);

  // Own child works
  assert.equal((await api("GET", `/api/fees/student/${db.studentA1._id}`, db.parentA)).status, 200);
  assert.equal((await api("GET", `/api/exams/student/${db.studentA1._id}`, db.parentA)).status, 200);
  assert.equal((await api("GET", `/api/attendance/student/${db.studentA1._id}`, db.parentA)).status, 200);

  // Notices for a parent stay inside the center
  const notices = await api("GET", "/api/announcements", db.parentB);
  assert.equal(notices.data.announcements.length, 0);

  // A parent cannot read a conversation that is not theirs
  assert.equal((await api("GET", `/api/messages/thread/${db.parentA._id}`, other)).status, 403);
  assert.equal((await api("GET", `/api/messages/thread/${db.parentA._id}`, db.parentA)).status, 200);
  assert.equal((await api("GET", `/api/messages/thread/${db.parentA._id}`, db.parentB)).status, 403);
});

test("bad input gives a clear 4xx error, not a server crash", async () => {
  const checks = [
    ["GET", "/api/students/not-an-id", db.adminA, undefined],
    ["PATCH", "/api/students/not-an-id", db.adminA, { name: "x" }],
    ["GET", `/api/students/000000000000000000000000`, db.adminA, undefined],
    ["GET", "/api/batches/not-an-id", db.adminA, undefined],
    ["GET", "/api/fees/not-an-id/receipt", db.adminA, undefined],
    ["POST", "/api/fees/not-an-id/pay", db.adminA, { amount: 50 }],
    ["POST", "/api/fees/generate", db.adminA, { month: "2026-13" }],
    ["POST", "/api/fees/generate", db.adminA, { month: "hello" }],
    ["POST", "/api/fees/generate", db.adminA, {}],
    ["POST", `/api/fees/${db.feeA._id}/pay`, db.adminA, { amount: -5 }],
    ["POST", `/api/fees/${db.feeA._id}/pay`, db.adminA, { amount: 9999 }],
    ["POST", `/api/fees/${db.feeA._id}/pay`, db.adminA, { amount: 5, method: "bitcoin" }],
    ["GET", "/api/fees?batchId=not-an-id", db.adminA, undefined],
    ["POST", "/api/fees/reminders/send", db.adminA, { parentId: "not-an-id" }],
    ["POST", "/api/fees/reminders/send", db.adminA, { parentId: db.parentA2._id }],
    ["GET", "/api/expenses", db.adminA, undefined],
    ["GET", "/api/expenses?month=2026-13", db.adminA, undefined],
    ["POST", "/api/expenses", db.adminA, { month: "2026-12", title: "x", amount: 0 }],
    ["POST", "/api/expenses", db.adminA, { month: "2026-12", title: "", amount: 10 }],
    ["POST", "/api/expenses", db.adminA, { month: "2026-12", title: "x", amount: 10, category: "toys" }],
    ["DELETE", "/api/expenses/not-an-id", db.adminA, undefined],
    ["POST", "/api/backup/restore", db.adminA, { app: "Wrong" }],
    ["POST", "/api/backup/restore", db.adminA, { app: "Pathoniq", version: 1, centerId: String(db.centerA._id), data: { fees: "nope" } }],
    ["POST", "/api/users/not-an-id/login-link", db.adminA, undefined],
    ["POST", "/api/auth/login-link", null, { token: "not-a-token" }],
    ["GET", "/api/reports?month=20-1", db.adminA, undefined],
    ["POST", "/api/announcements", db.adminA, { title: "x".repeat(500), body: "hi" }],
    ["POST", "/api/announcements", db.adminA, { title: "", body: "" }],
    ["POST", "/api/messages", db.adminA, { parentId: "not-an-id", body: "hi" }],
    ["POST", "/api/messages", db.adminA, { parentId: db.parentA._id, body: "x".repeat(3000) }],
    ["POST", "/api/messages", db.adminA, { parentId: db.teacherA._id, body: "teacher is not a parent" }],
    ["POST", "/api/attendance", db.teacherA, { batchId: db.batchA._id, date: "10-12-2026", records: [] }],
    ["POST", "/api/students", db.adminA, { name: "" }],
    ["PATCH", "/api/center", db.adminA, { name: "" }],
    ["POST", "/api/auth/change-password", db.adminA, { currentPassword: "secret123", newPassword: "123" }],
  ];

  for (const [method, path, user, body] of checks) {
    const r = await api(method, path, user, body);
    assert.ok(r.status >= 400 && r.status < 500, `${method} ${path} gave ${r.status}`);
    assert.ok(r.status !== 500, `${method} ${path} crashed the server`);
    assert.equal(r.data.success, false, `${method} ${path} must report failure`);
  }

  // Nothing changed after all the bad requests
  assert.equal((await Fee.findById(db.feeA._id)).paid, 200);
  assert.equal((await Student.countDocuments({ center: db.centerA._id })), 1);
});

test("a center that is not active yet cannot use the API", async () => {
  const login = await api("POST", "/api/auth/login", null, { phone: "02000000009", password: "secret123" });
  assert.equal(login.status, 403);
  assert.equal(login.data.code, "SESSION_ENDED");

  // A token made before the center was locked also fails
  assert.equal((await api("GET", "/api/students", db.pendingAdmin)).status, 403);
});

test("a sign-in link signs in only its own parent, and only once", async () => {
  const linkA = await api("POST", `/api/users/${db.parentA._id}/login-link`, db.adminA);
  assert.equal(linkA.status, 200);
  const token = new URL(linkA.data.url).searchParams.get("token");
  assert.equal(linkA.data.parent.phone, db.parentA.phone);

  const signIn = await api("POST", "/api/auth/login-link", null, { token });
  assert.equal(signIn.status, 200);
  assert.equal(signIn.data.user.id, String(db.parentA._id));
  assert.equal((await api("POST", "/api/auth/login-link", null, { token })).status, 401);
});

test("many wrong passwords are blocked by the login rate limit", async () => {
  let blocked = false;
  for (let i = 0; i < 20 && !blocked; i++) {
    const r = await api("POST", "/api/auth/login", null, { phone: "02999999999", password: `wrong-${i}` });
    if (r.status === 429) blocked = true;
    else assert.equal(r.status, 401, "wrong password must answer 401 before the limit");
  }
  assert.equal(blocked, true, "login must answer 429 after too many wrong passwords");
});

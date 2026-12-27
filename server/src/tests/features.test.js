// Tests for the new features: fee reminders, attendance parent contacts, expenses + net report,
// backup and restore, and the WhatsApp one-time sign-in link.
// Uses its own database (aponiq_test_features) and never touches demo data.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.MONGO_URI = process.env.TEST_FEATURES_MONGO_URI || "mongodb://127.0.0.1:27017/aponiq_test_features";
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
const { default: Message } = await import("../models/Message.js");
const { signToken } = await import("../utils/generateToken.js");

let server;
let base;
const db = {};

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();

  db.center = await Center.create({
    name: "Feature Center",
    status: "active",
    plan: "pro",
    phone: "01700000000",
    subscriptionEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });
  const mk = (name, phone, role) =>
    User.create({ name, phone, role, center: db.center._id, password: "secret123" });
  db.admin = await mk("Admin", "03000000001", "admin");
  db.teacher = await mk("Teacher", "03000000002", "teacher");
  db.parent1 = await mk("Parent One", "03000000003", "parent");
  db.parent2 = await mk("Parent Two", "03000000004", "parent");
  db.parent3 = await mk("Parent Three", "03000000005", "parent");

  db.batch = await Batch.create({ center: db.center._id, name: "Math Batch", subject: "Math", teacher: db.teacher._id, monthlyFee: 500 });
  db.kid1 = await Student.create({ center: db.center._id, studentId: "STU-0001", name: "Kid One", parents: [db.parent1._id] });
  db.kid2 = await Student.create({ center: db.center._id, studentId: "STU-0002", name: "Kid Two", parents: [db.parent1._id] });
  db.kid3 = await Student.create({ center: db.center._id, studentId: "STU-0003", name: "Kid Three", parents: [db.parent2._id] });

  for (const s of [db.kid1, db.kid2, db.kid3]) {
    await Enrollment.create({ center: db.center._id, student: s._id, batch: db.batch._id, roll: 1, monthlyFee: 500 });
  }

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

test("fee reminders group unpaid fees by parent, and send in-app reminders", async () => {
  // Two months of dues for every active student
  assert.equal((await api("POST", "/api/fees/generate", db.admin, { month: "2026-11" })).status, 201);
  assert.equal((await api("POST", "/api/fees/generate", db.admin, { month: "2026-12" })).status, 201);

  // Kid Three pays November in full
  const nov = await Fee.findOne({ student: db.kid3._id, month: "2026-11" });
  assert.equal((await api("POST", `/api/fees/${nov._id}/pay`, db.admin, { amount: 500 })).status, 200);

  const rem = await api("GET", "/api/fees/reminders", db.admin);
  assert.equal(rem.status, 200);
  assert.equal(rem.data.count, 2);
  assert.equal(rem.data.totalDue, 2500); // parent1: 2 kids x 2 months x 500, parent2: 1 month x 500
  const one = rem.data.parents.find((p) => p.parent.phone === "03000000003");
  assert.equal(one.totalDue, 2000);
  assert.equal(one.children.length, 2);
  assert.deepEqual(one.children[0].months.map((m) => m.month), ["2026-11", "2026-12"]);
  assert.equal(rem.data.withoutParent.length, 0);

  // Parents and teachers cannot read reminders or send them
  assert.equal((await api("GET", "/api/fees/reminders", db.parent1)).status, 403);
  assert.equal((await api("POST", "/api/fees/reminders/send", db.teacher, {})).status, 403);

  // Send to all: one message per parent in the middle of their dues
  const sent = await api("POST", "/api/fees/reminders/send", db.admin, {});
  assert.equal(sent.status, 201);
  assert.equal(sent.data.sent, 2);

  const unread = await api("GET", "/api/messages/unread", db.parent1);
  assert.equal(unread.data.count, 1);
  const thread = await api("GET", "/api/messages/thread/me", db.parent1);
  const msg = thread.data.messages[0];
  assert.match(msg.body, /Kid One: Tk 1,000 \(2026-11, 2026-12\)/);
  assert.match(msg.body, /Total due: Tk 2,000/);

  // Single parent send, and a parent with nothing due gives 404
  const oneSend = await api("POST", "/api/fees/reminders/send", db.admin, { parentId: String(db.parent2._id) });
  assert.equal(oneSend.data.sent, 1);
  // Parent Two has two unread reminders now: the one to all, and the single one
  assert.equal((await api("GET", "/api/messages/unread", db.parent2)).data.count, 2);
  const none = await api("POST", "/api/fees/reminders/send", db.admin, { parentId: String(db.parent3._id) });
  assert.equal(none.status, 404);
});

test("teachers get parent phone numbers with the attendance roster", async () => {
  const r = await api("GET", `/api/attendance?batchId=${db.batch._id}&date=2026-12-10`, db.teacher);
  assert.equal(r.status, 200);
  assert.equal(r.data.batchName, "Math Batch");
  const kid = r.data.roster.find((s) => s.name === "Kid One");
  assert.equal(kid.parents.length, 1);
  assert.equal(kid.parents[0].phone, "03000000003");
  assert.equal(kid.parents[0].name, "Parent One");
});

test("expenses are added per month and change the net in the report", async () => {
  const before = await api("GET", "/api/reports?month=2026-12", db.admin);
  const collected = before.data.fees.collected;

  assert.equal((await api("POST", "/api/expenses", db.admin, { month: "2026-12", title: "Room rent", category: "rent", amount: 1000 })).status, 201);
  assert.equal((await api("POST", "/api/expenses", db.admin, { month: "2026-12", title: "Teacher salary", category: "salary", amount: 2000 })).status, 201);
  assert.equal((await api("POST", "/api/expenses", db.admin, { month: "2026-12", title: "Bad", amount: -50 })).status, 400);
  assert.equal((await api("POST", "/api/expenses", db.admin, { month: "2026-12", title: "Bad", amount: 10, category: "toys" })).status, 400);
  assert.equal((await api("POST", "/api/expenses", db.admin, { month: "2026-1x", title: "Bad", amount: 10 })).status, 400);
  assert.equal((await api("GET", "/api/expenses?month=2026-12", db.parent1)).status, 403);

  const list = await api("GET", "/api/expenses?month=2026-12", db.admin);
  assert.equal(list.data.count, 2);
  assert.equal(list.data.total, 3000);

  const after = await api("GET", "/api/reports?month=2026-12", db.admin);
  assert.equal(after.data.profit.expenses, 3000);
  assert.equal(after.data.profit.net, collected - 3000);
  assert.equal(after.data.trend.find((t) => t.month === "2026-12").expenses, 3000);
  assert.equal(after.data.trend.find((t) => t.month === "2026-11").expenses, 0);

  // Dashboard chart data: last 6 months of income and expenses
  const dash = await api("GET", "/api/dashboard/admin", db.admin);
  assert.equal(dash.status, 200);
  assert.equal(dash.data.trend.length, 6);
  assert.equal(dash.data.trend[5].expenses, 3000);
  assert.equal(dash.data.trend[5].income, collected);

  // Remove one expense: totals follow
  const rent = list.data.expenses.find((e) => e.title === "Room rent");
  assert.equal((await api("DELETE", `/api/expenses/${rent._id}`, db.admin)).status, 200);
  assert.equal((await api("DELETE", `/api/expenses/${rent._id}`, db.admin)).status, 404);
  assert.equal((await api("GET", "/api/expenses?month=2026-12", db.admin)).data.total, 2000);
  assert.equal((await api("GET", "/api/reports?month=2026-12", db.admin)).data.profit.net, collected - 2000);
});

test("a backup can be downloaded and restored, and bad files are refused safely", async () => {
  const exp = await api("GET", "/api/backup", db.admin);
  assert.equal(exp.status, 200);
  assert.equal(exp.data.app, "Pathoniq");
  assert.equal(exp.data.data.students.length, 3);
  assert.equal(exp.data.data.fees.length, 6);
  assert.equal(exp.data.data.expenses.length, 1);
  assert.equal(exp.data.data.messages.length, 3);
  assert.equal(exp.data.data.users.some((u) => "password" in u), false, "backup must not hold passwords");

  // Only admins can use backup routes
  assert.equal((await api("GET", "/api/backup", db.parent1)).status, 403);
  assert.equal((await api("POST", "/api/backup/restore", db.teacher, exp.data)).status, 403);

  // Delete a student and remove an expense, then restore
  assert.equal((await api("DELETE", `/api/students/${db.kid3._id}`, db.admin)).status, 200);
  const expensesNow = await api("GET", "/api/expenses?month=2026-12", db.admin);
  await api("DELETE", `/api/expenses/${expensesNow.data.expenses[0]._id}`, db.admin);
  assert.equal((await api("GET", "/api/students", db.admin)).data.count, 2);

  const restored = await api("POST", "/api/backup/restore", db.admin, exp.data);
  assert.equal(restored.status, 200);
  assert.equal(restored.data.restored.students, 3);
  assert.equal((await api("GET", "/api/students", db.admin)).data.count, 3);
  assert.equal((await api("GET", "/api/expenses?month=2026-12", db.admin)).data.total, 2000);
  assert.equal(await Message.countDocuments({ center: db.center._id }), 3);
  assert.equal((await api("GET", "/api/batches", db.admin)).data.count, 1);

  // Logins are untouched: the parent can still sign in with the same password
  const login = await api("POST", "/api/auth/login", null, { phone: "03000000003", password: "secret123" });
  assert.equal(login.status, 200);

  // A backup of another center is refused, and nothing is deleted
  assert.equal((await api("POST", "/api/backup/restore", db.admin, { ...exp.data, centerId: "000000000000000000000000" })).status, 400);
  assert.equal((await api("GET", "/api/students", db.admin)).data.count, 3);

  // A damaged backup is refused before any delete
  const broken = structuredClone(exp.data);
  broken.data.fees[0].student = "000000000000000000000000";
  assert.equal((await api("POST", "/api/backup/restore", db.admin, broken)).status, 400);
  assert.equal((await api("GET", "/api/students", db.admin)).data.count, 3);
  assert.equal((await api("POST", "/api/backup/restore", db.admin, { app: "Other", data: {} })).status, 400);
});

test("a one-time sign-in link signs the parent in, then stops working", async () => {
  // Only an admin of the same center can make a link for a parent
  assert.equal((await api("POST", `/api/users/${db.parent1._id}/login-link`, db.parent1)).status, 403);
  assert.equal((await api("POST", `/api/users/${db.teacher._id}/login-link`, db.admin)).status, 404);
  assert.equal((await api("POST", "/api/users/not-an-id/login-link", db.admin)).status, 400);

  const made = await api("POST", `/api/users/${db.parent1._id}/login-link`, db.admin);
  assert.equal(made.status, 200);
  assert.match(made.data.url, /^http:\/\/localhost:5173\/login-link\?token=[a-f0-9]{64}$/);
  assert.equal(made.data.parent.phone, "03000000003");
  const token = new URL(made.data.url).searchParams.get("token");

  // The token is not stored in plain text
  const saved = await User.findById(db.parent1._id).select("+loginTokenHash +loginTokenExp");
  assert.ok(saved.loginTokenHash && saved.loginTokenHash !== token);
  assert.ok(saved.loginTokenExp > new Date());

  const signIn = await api("POST", "/api/auth/login-link", null, { token });
  assert.equal(signIn.status, 200);
  assert.equal(signIn.data.user.role, "parent");
  assert.equal(signIn.data.user.id, String(db.parent1._id));

  // One-time: the same link cannot be used again
  assert.equal((await api("POST", "/api/auth/login-link", null, { token })).status, 401);
  assert.equal((await api("POST", "/api/auth/login-link", null, { token: "abc" })).status, 400);

  // An expired link does not work
  const again = await api("POST", `/api/users/${db.parent1._id}/login-link`, db.admin);
  const token2 = new URL(again.data.url).searchParams.get("token");
  await User.updateOne({ _id: db.parent1._id }, { $set: { loginTokenExp: new Date(Date.now() - 1000) } });
  assert.equal((await api("POST", "/api/auth/login-link", null, { token: token2 })).status, 401);

  // A disabled parent cannot get a link or sign in with an old one
  const third = await api("POST", `/api/users/${db.parent1._id}/login-link`, db.admin);
  const token3 = new URL(third.data.url).searchParams.get("token");
  await User.updateOne({ _id: db.parent1._id }, { $set: { isActive: false } });
  assert.equal((await api("POST", `/api/auth/login-link`, null, { token: token3 })).status, 403);
  assert.equal((await api("POST", `/api/users/${db.parent1._id}/login-link`, db.admin)).status, 400);
  await User.updateOne({ _id: db.parent1._id }, { $set: { isActive: true } });
  assert.ok(Message);
});

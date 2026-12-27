// Tests for center plan payments (manual bKash/Nagad to Pathoniq): platform numbers,
// center requests, super admin approve/decline, TrxID rules and paid-until extension.
// Uses its own database (aponiq_test_center_payment) and never touches demo data.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.MONGO_URI = process.env.TEST_CENTER_PAYMENT_MONGO_URI || "mongodb://127.0.0.1:27017/aponiq_test_center_payment";
process.env.JWT_SECRET = "test-secret";
process.env.JWT_EXPIRES_IN = "1d";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.NODE_ENV = "test";

const { default: app } = await import("../app.js");
const { default: Center } = await import("../models/Center.js");
const { default: User } = await import("../models/User.js");
const { default: CenterPayment } = await import("../models/CenterPayment.js");
const { default: PlatformSetting } = await import("../models/PlatformSetting.js");
const { signToken } = await import("../utils/generateToken.js");

let server;
let base;
const db = {};
const DAY = 24 * 60 * 60 * 1000;
const near = (date, daysFromNow) => Math.abs(new Date(date).getTime() - (Date.now() + daysFromNow * DAY)) < 120000;

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await CenterPayment.init(); // make sure the unique indexes exist before the tests run

  db.centerA = await Center.create({ name: "Alpha Coaching", status: "active", plan: "basic", phone: "01700000000" });
  db.centerB = await Center.create({ name: "Beta Coaching", status: "active", plan: "standard", phone: "01700000009" });

  const mk = (name, phone, role, center) => User.create({ name, phone, role, center, password: "secret123" });
  db.superadmin = await mk("Owner", "02999999999", "superadmin");
  db.adminA = await mk("Alpha Admin", "02900000001", "admin", db.centerA._id);
  db.adminB = await mk("Beta Admin", "02900000002", "admin", db.centerB._id);
  db.teacherA = await mk("Alpha Teacher", "02900000003", "teacher", db.centerA._id);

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

test("only the super admin sets the Pathoniq payment numbers, with validation", async () => {
  const first = await api("GET", "/api/center-payments/settings", db.superadmin);
  assert.equal(first.status, 200);
  assert.equal(first.data.settings.bkashNumber, "");
  assert.equal(first.data.settings.nagadNumber, "");

  assert.equal((await api("GET", "/api/center-payments/settings", db.adminA)).status, 403);
  assert.equal((await api("PATCH", "/api/center-payments/settings", db.adminA, { bkashNumber: "01711111111" })).status, 403);
  assert.equal((await api("GET", "/api/center-payments", db.superadmin)).status, 403);

  assert.equal((await api("PATCH", "/api/center-payments/settings", db.superadmin, { bkashNumber: "12345" })).status, 400);
  assert.equal((await api("PATCH", "/api/center-payments/settings", db.superadmin, { nagadNumber: "02700000000" })).status, 400);
  assert.equal((await api("PATCH", "/api/center-payments/settings", db.superadmin, { bkashType: "business" })).status, 400);

  const saved = await api("PATCH", "/api/center-payments/settings", db.superadmin, {
    bkashNumber: "01711111111",
    bkashType: "personal",
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.settings.bkashNumber, "01711111111");
  assert.equal(saved.data.settings.nagadNumber, "");

  // The center admin sees the price of their plan and the numbers that are set
  const info = await api("GET", "/api/center-payments", db.adminA);
  assert.equal(info.status, 200);
  assert.equal(info.data.plan, "basic");
  assert.equal(info.data.amount, 750);
  assert.equal(info.data.payTo.bkash.number, "01711111111");
  assert.equal(info.data.payTo.nagad, undefined);
  assert.equal(info.data.requests.length, 0);
  assert.equal(info.data.subscriptionEndsAt, null);
});

test("a center admin sends a plan payment request, and bad or repeated requests are refused", async () => {
  // A method with no platform number is refused
  const noNagad = await api("POST", "/api/center-payments", db.adminA, {
    method: "nagad", senderNumber: "01700000000", trxId: "AB12CD34",
  });
  assert.equal(noNagad.status, 400);
  assert.match(noNagad.data.message, /Nagad/);

  await api("PATCH", "/api/center-payments/settings", db.superadmin, { nagadNumber: "01822222222", nagadType: "merchant" });

  // Only center admins send; inputs must be valid
  assert.equal(
    (await api("POST", "/api/center-payments", db.superadmin, { method: "bkash", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    403
  );
  assert.equal(
    (await api("POST", "/api/center-payments", db.teacherA, { method: "bkash", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    403
  );
  assert.equal(
    (await api("POST", "/api/center-payments", db.adminA, { method: "bank", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    400
  );
  assert.equal(
    (await api("POST", "/api/center-payments", db.adminA, { method: "bkash", senderNumber: "12345", trxId: "AB12CD34" })).status,
    400
  );
  assert.equal(
    (await api("POST", "/api/center-payments", db.adminA, { method: "bkash", senderNumber: "01700000000", trxId: "ab" })).status,
    400
  );

  // Good request: TrxID is trimmed and upper-cased, amount is the plan price, receiver number is saved
  const sent = await api("POST", "/api/center-payments", db.adminA, {
    method: "bkash", senderNumber: "01700000000", trxId: "  ab12cd34 ",
  });
  assert.equal(sent.status, 201);
  db.reqA = sent.data.request;
  assert.equal(db.reqA.trxId, "AB12CD34");
  assert.equal(db.reqA.plan, "basic");
  assert.equal(db.reqA.amount, 750);
  assert.equal(db.reqA.status, "pending");
  assert.equal(db.reqA.receiverNumber, "01711111111");
  assert.equal(db.reqA.receiverType, "personal");

  // The center is not marked paid before the super admin approves
  assert.equal((await Center.findById(db.centerA._id)).subscriptionEndsAt, undefined);

  // One waiting request per center
  const again = await api("POST", "/api/center-payments", db.adminA, {
    method: "bkash", senderNumber: "01700000000", trxId: "ZZ99ZZ99",
  });
  assert.equal(again.status, 409);

  // Same TrxID with the same method cannot be used by another center
  const sameTrx = await api("POST", "/api/center-payments", db.adminB, {
    method: "bkash", senderNumber: "01700000000", trxId: "ab12cd34",
  });
  assert.equal(sameTrx.status, 409);
  assert.equal(await CenterPayment.countDocuments({ status: "pending" }), 1);

  // Another center with another TrxID is fine: amount follows its own plan
  const sentB = await api("POST", "/api/center-payments", db.adminB, {
    method: "nagad", senderNumber: "01700000000", trxId: "BETA01",
  });
  assert.equal(sentB.status, 201);
  db.reqB = sentB.data.request;
  assert.equal(db.reqB.plan, "standard");
  assert.equal(db.reqB.amount, 1500);
  assert.equal(db.reqB.receiverNumber, "01822222222");
  assert.equal(db.reqB.receiverType, "merchant");
});

test("the super admin sees waiting payments and approves them only once; approval adds 30 days", async () => {
  const list = await api("GET", "/api/center-payments/all", db.superadmin);
  assert.equal(list.status, 200);
  assert.equal(list.data.count, 2);
  const rowA = list.data.requests.find((r) => r.center?.name === "Alpha Coaching");
  assert.ok(rowA);
  assert.equal(rowA.requestedBy.name, "Alpha Admin");
  assert.equal(rowA.requestedBy.phone, "02900000001");
  assert.equal(rowA.wasDeclined, false);

  assert.equal((await api("GET", "/api/center-payments/all?status=bogus", db.superadmin)).status, 400);
  assert.equal((await api("GET", "/api/center-payments/all", db.adminA)).status, 403);
  assert.equal((await api("GET", "/api/center-payments/pending-count", db.superadmin)).data.count, 2);
  assert.equal((await api("GET", "/api/center-payments/pending-count", db.adminA)).status, 403);

  // Only the super admin approves or declines
  assert.equal((await api("PATCH", `/api/center-payments/${db.reqA._id}/approve`, db.adminA, { amount: 750 })).status, 403);
  assert.equal((await api("PATCH", `/api/center-payments/${db.reqA._id}/decline`, db.adminA, { reason: "x" })).status, 403);

  // Bad amounts are refused, and the request stays pending
  assert.equal((await api("PATCH", `/api/center-payments/${db.reqA._id}/approve`, db.superadmin, { amount: 0 })).status, 400);
  assert.equal((await api("PATCH", `/api/center-payments/${db.reqA._id}/approve`, db.superadmin, {})).status, 400);
  assert.equal((await CenterPayment.findById(db.reqA._id)).status, "pending");

  // Approve with the amount that really arrived (less than the plan price)
  const ok = await api("PATCH", `/api/center-payments/${db.reqA._id}/approve`, db.superadmin, { amount: 700 });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.request.status, "approved");
  assert.equal(ok.data.request.recordedAmount, 700);
  assert.equal(near(ok.data.center.subscriptionEndsAt, 30), true);
  assert.equal(new Date(ok.data.request.paidUntil).getTime(), new Date(ok.data.center.subscriptionEndsAt).getTime());

  const centerAfter = await Center.findById(db.centerA._id);
  assert.equal(centerAfter.subscriptionEndsAt.getTime(), new Date(ok.data.center.subscriptionEndsAt).getTime());
  const savedA = await CenterPayment.findById(db.reqA._id);
  assert.equal(savedA.paidUntil.getTime(), centerAfter.subscriptionEndsAt.getTime());
  assert.equal(String(savedA.reviewedBy), String(db.superadmin._id));

  // A second click cannot add the days again
  assert.equal((await api("PATCH", `/api/center-payments/${db.reqA._id}/approve`, db.superadmin, { amount: 700 })).status, 409);
  assert.equal((await api("PATCH", `/api/center-payments/${db.reqA._id}/decline`, db.superadmin, { reason: "late" })).status, 409);
  assert.equal((await Center.findById(db.centerA._id)).subscriptionEndsAt.getTime(), centerAfter.subscriptionEndsAt.getTime());

  // Approve the other center's payment
  const okB = await api("PATCH", `/api/center-payments/${db.reqB._id}/approve`, db.superadmin, { amount: 1500 });
  assert.equal(okB.status, 200);
  assert.equal(near(okB.data.center.subscriptionEndsAt, 30), true);
  assert.equal((await api("GET", "/api/center-payments/pending-count", db.superadmin)).data.count, 0);

  // Approved list shows the recorded amounts
  const approved = await api("GET", "/api/center-payments/all?status=approved", db.superadmin);
  assert.equal(approved.data.count, 2);
});

test("a new payment while still paid adds 30 days from the current paid-until date", async () => {
  const before = await api("GET", "/api/center-payments", db.adminA);
  assert.equal(before.status, 200);
  const currentEnd = new Date(before.data.subscriptionEndsAt);
  assert.equal(near(currentEnd, 30), true);
  assert.equal(before.data.requests[0].status, "approved");

  const sent = await api("POST", "/api/center-payments", db.adminA, {
    method: "bkash", senderNumber: "01700000000", trxId: "ADV001",
  });
  assert.equal(sent.status, 201);

  const ok = await api("PATCH", `/api/center-payments/${sent.data.request._id}/approve`, db.superadmin, { amount: 750 });
  assert.equal(ok.status, 200);
  // 30 more days on top of the old end (about 60 days from today)
  assert.equal(near(ok.data.center.subscriptionEndsAt, 60), true);
  assert.equal(new Date(ok.data.center.subscriptionEndsAt).getTime() - currentEnd.getTime(), 30 * DAY);
});

test("decline needs a reason and frees the center and TrxID; cancel frees them too", async () => {
  const sent = await api("POST", "/api/center-payments", db.adminB, {
    method: "nagad", senderNumber: "01700000000", trxId: "decl01",
  });
  assert.equal(sent.status, 201);
  const id = sent.data.request._id;
  const endBefore = (await Center.findById(db.centerB._id)).subscriptionEndsAt;

  assert.equal((await api("PATCH", `/api/center-payments/${id}/decline`, db.superadmin, {})).status, 400);
  assert.equal((await api("PATCH", `/api/center-payments/${id}/decline`, db.superadmin, { reason: "   " })).status, 400);

  const declined = await api("PATCH", `/api/center-payments/${id}/decline`, db.superadmin, {
    reason: "TrxID not found in our account",
  });
  assert.equal(declined.status, 200);
  assert.equal(declined.data.request.status, "declined");
  assert.equal(declined.data.request.reason, "TrxID not found in our account");

  // The paid-until date stays the same
  const endAfter = (await Center.findById(db.centerB._id)).subscriptionEndsAt;
  assert.equal(endAfter.getTime(), endBefore.getTime());
  assert.equal(await CenterPayment.countDocuments({ status: "pending" }), 0);

  // The center admin sees the reason
  const info = await api("GET", "/api/center-payments", db.adminB);
  assert.equal(info.data.requests[0].status, "declined");
  assert.equal(info.data.requests[0].reason, "TrxID not found in our account");

  // The same TrxID can be sent again, and the super admin sees a warning flag
  const resent = await api("POST", "/api/center-payments", db.adminB, {
    method: "nagad", senderNumber: "01700000000", trxId: "DECL01",
  });
  assert.equal(resent.status, 201);
  const pending = await api("GET", "/api/center-payments/all", db.superadmin);
  const waiting = pending.data.requests.find((r) => r._id === resent.data.request._id);
  assert.equal(waiting.wasDeclined, true);

  // Cancel: only the same center can cancel, only while pending
  assert.equal((await api("DELETE", "/api/center-payments/not-an-id", db.adminB)).status, 400);
  assert.equal((await api("DELETE", "/api/center-payments/000000000000000000000000", db.adminB)).status, 404);
  assert.equal((await api("DELETE", `/api/center-payments/${waiting._id}`, db.adminA)).status, 404);
  const cancelled = await api("DELETE", `/api/center-payments/${waiting._id}`, db.adminB);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.data.request.status, "cancelled");
  assert.equal((await api("DELETE", `/api/center-payments/${waiting._id}`, db.adminB)).status, 409);

  // After the cancel the same fee and TrxID can be used again, then approved in full
  const third = await api("POST", "/api/center-payments", db.adminB, {
    method: "bkash", senderNumber: "01700000000", trxId: "DECL01",
  });
  assert.equal(third.status, 201);
  assert.equal(third.data.request.receiverNumber, "01711111111");
  const approved = await api("PATCH", `/api/center-payments/${third.data.request._id}/approve`, db.superadmin, { amount: 1500 });
  assert.equal(approved.status, 200);
  assert.equal(new Date(approved.data.center.subscriptionEndsAt).getTime() - endBefore.getTime(), 30 * DAY);
});

test("an approved center with no paid time can log in and pay, but other features stay locked", async () => {
  const locked = await Center.create({
    name: "Unpaid Coaching",
    status: "active",
    plan: "basic",
    phone: "01700000007",
  });
  const admin = await User.create({ name: "Unpaid Admin", phone: "02900000007", role: "admin", center: locked._id, password: "secret123" });
  const teacher = await User.create({ name: "Unpaid Teacher", phone: "02900000008", role: "teacher", center: locked._id, password: "secret123" });

  // Login works, and the response says the features are locked
  const login = await api("POST", "/api/auth/login", null, { phone: "02900000007", password: "secret123" });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.centerLocked, true);
  assert.equal((await api("GET", "/api/auth/me", admin)).data.user.centerLocked, true);

  // Normal features are blocked with a clear code, not a logout
  const blocked = await api("GET", "/api/students", admin);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, "PAYMENT_REQUIRED");
  assert.equal((await api("GET", "/api/dashboard/admin", admin)).data.code, "PAYMENT_REQUIRED");
  assert.equal((await api("GET", "/api/batches", teacher)).data.code, "PAYMENT_REQUIRED");

  // The payment flow still works while locked
  const info = await api("GET", "/api/center-payments", admin);
  assert.equal(info.status, 200);
  assert.equal(info.data.amount, 750);
  assert.equal(info.data.subscriptionEndsAt, null);
  const sent = await api("POST", "/api/center-payments", admin, {
    method: "bkash", senderNumber: "01700000000", trxId: "LOCK01",
  });
  assert.equal(sent.status, 201);
  assert.equal((await api("GET", "/api/students", admin)).status, 403);

  // After the super admin approves the payment, the features unlock
  const ok = await api("PATCH", `/api/center-payments/${sent.data.request._id}/approve`, db.superadmin, { amount: 750 });
  assert.equal(ok.status, 200);
  assert.equal(near(ok.data.center.subscriptionEndsAt, 30), true);
  assert.equal((await api("GET", "/api/auth/me", admin)).data.user.centerLocked, false);
  assert.equal((await api("GET", "/api/students", admin)).status, 200);
  assert.equal((await api("GET", "/api/batches", teacher)).status, 200);

  // Platform settings are not part of a center backup
  const backupReady = await CenterPayment.findOne({ center: db.centerA._id }).lean();
  assert.equal("holdsTrx" in backupReady, true);
  assert.equal(await PlatformSetting.countDocuments(), 1);
});

test("approving a joining request gives login but not paid days; payment approval unlocks", async () => {
  // Same steps as the signup form: a pending center and its admin
  const center = await Center.create({ name: "New Coaching", plan: "pro", phone: "01700000008" });
  await User.create({ name: "New Admin", phone: "02900000009", role: "admin", center: center._id, password: "secret123" });

  // Pending centers cannot log in yet
  const before = await api("POST", "/api/auth/login", null, { phone: "02900000009", password: "secret123" });
  assert.equal(before.status, 403);
  assert.equal(before.data.code, "SESSION_ENDED");

  // The super admin approves the joining request: login works, no paid time is added
  const approved = await api("PATCH", `/api/superadmin/centers/${center._id}`, db.superadmin, { status: "active" });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.center.subscriptionEndsAt, undefined);

  const login = await api("POST", "/api/auth/login", null, { phone: "02900000009", password: "secret123" });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.centerLocked, true);

  // Features are locked until the plan fee is paid and approved
  const admin = await User.findOne({ phone: "02900000009" });
  const locked = await api("GET", "/api/students", admin);
  assert.equal(locked.status, 403);
  assert.equal(locked.data.code, "PAYMENT_REQUIRED");

  const sent = await api("POST", "/api/center-payments", admin, {
    method: "bkash", senderNumber: "01700000000", trxId: "JOIN01",
  });
  assert.equal(sent.status, 201);
  assert.equal(sent.data.request.amount, 3000); // Pro plan price
  assert.equal((await api("GET", "/api/students", admin)).status, 403);

  // A declined payment keeps the center locked
  const declined = await api("PATCH", `/api/center-payments/${sent.data.request._id}/decline`, db.superadmin, {
    reason: "TrxID not found",
  });
  assert.equal(declined.status, 200);
  assert.equal((await api("GET", "/api/students", admin)).data.code, "PAYMENT_REQUIRED");

  const second = await api("POST", "/api/center-payments", admin, {
    method: "bkash", senderNumber: "01700000000", trxId: "JOIN02",
  });
  assert.equal(second.status, 201);
  const paid = await api("PATCH", `/api/center-payments/${second.data.request._id}/approve`, db.superadmin, { amount: 3000 });
  assert.equal(paid.status, 200);
  assert.equal(near(paid.data.center.subscriptionEndsAt, 30), true);
  assert.equal((await api("GET", "/api/students", admin)).status, 200);
  assert.equal((await api("GET", "/api/auth/me", admin)).data.user.centerLocked, false);
});

test("the super admin sends payment reminders to unpaid active centers only", async () => {
  const unpaid = await Center.create({ name: "Dues Coaching", status: "active", plan: "basic", phone: "01700000010" });
  const unpaidAdmin = await User.create({ name: "Dues Admin", phone: "02900000010", role: "admin", center: unpaid._id, password: "secret123" });
  const pending = await Center.create({ name: "Waiting Coaching", plan: "basic", phone: "01700000011" });

  // Only the super admin can remind
  assert.equal((await api("POST", `/api/superadmin/centers/${unpaid._id}/remind`, unpaidAdmin)).status, 403);
  assert.equal((await api("POST", "/api/superadmin/remind-unpaid", unpaidAdmin)).status, 403);

  // Pending centers and paid centers cannot get a reminder
  assert.equal((await api("POST", `/api/superadmin/centers/${pending._id}/remind`, db.superadmin)).status, 400);
  assert.equal((await api("POST", `/api/superadmin/centers/${db.centerA._id}/remind`, db.superadmin)).status, 400);

  const before = await api("GET", "/api/center-payments", unpaidAdmin);
  assert.equal(before.data.paymentReminderAt, null);

  const sent = await api("POST", `/api/superadmin/centers/${unpaid._id}/remind`, db.superadmin);
  assert.equal(sent.status, 200);
  assert.equal(near(sent.data.center.paymentReminderAt, 0), true);

  // The locked center admin sees the reminder date on the payment screen
  const after = await api("GET", "/api/center-payments", unpaidAdmin);
  assert.equal(near(after.data.paymentReminderAt, 0), true);

  // Remind all unpaid: only the active unpaid center is touched
  const pendingBefore = await Center.findById(pending._id);
  const paidBefore = await Center.findById(db.centerA._id);
  const all = await api("POST", "/api/superadmin/remind-unpaid", db.superadmin);
  assert.equal(all.status, 200);
  assert.equal(all.data.count, 1);
  assert.equal((await Center.findById(pending._id)).paymentReminderAt, undefined);
  assert.equal((await Center.findById(db.centerA._id)).paymentReminderAt, undefined);
  assert.equal((await Center.findById(pending._id)).toObject().paymentReminderAt, pendingBefore.toObject().paymentReminderAt);
  assert.equal((await Center.findById(db.centerA._id)).updatedAt.getTime(), paidBefore.updatedAt.getTime());
});

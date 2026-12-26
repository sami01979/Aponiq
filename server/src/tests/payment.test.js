// Tests for parent fee payments (manual bKash/Nagad): center numbers, parent requests,
// admin approve/decline, TrxID rules and cash overlap.
// Uses its own database (aponiq_test_payment) and never touches demo data.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.MONGO_URI = process.env.TEST_PAYMENT_MONGO_URI || "mongodb://127.0.0.1:27017/aponiq_test_payment";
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
const { default: PaymentRequest } = await import("../models/PaymentRequest.js");
const { signToken } = await import("../utils/generateToken.js");

let server;
let base;
const db = {};

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await PaymentRequest.init(); // make sure the unique indexes exist before the tests run

  const paidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  db.center = await Center.create({
    name: "Pay Center",
    status: "active",
    plan: "standard",
    phone: "01700000000",
    subscriptionEndsAt: paidUntil,
  });
  db.otherCenter = await Center.create({
    name: "Other Center",
    status: "active",
    plan: "standard",
    phone: "01700000009",
    bkashNumber: "01799999999",
    subscriptionEndsAt: paidUntil,
  });

  const mk = (name, phone, role, center) => User.create({ name, phone, role, center, password: "secret123" });
  db.admin = await mk("Admin", "03000000001", "admin", db.center._id);
  db.admin2 = await mk("Other Admin", "03000000002", "admin", db.otherCenter._id);
  db.teacher = await mk("Teacher", "03000000003", "teacher", db.center._id);
  db.parent1 = await mk("Parent One", "03000000004", "parent", db.center._id);
  db.parent2 = await mk("Parent Two", "03000000005", "parent", db.center._id);

  db.batch = await Batch.create({ center: db.center._id, name: "Math Batch", subject: "Math", teacher: db.teacher._id, monthlyFee: 500 });
  db.kid1 = await Student.create({ center: db.center._id, studentId: "STU-0001", name: "Kid One", parents: [db.parent1._id] });
  db.kid2 = await Student.create({ center: db.center._id, studentId: "STU-0002", name: "Kid Two", parents: [db.parent2._id] });

  db.enr1 = await Enrollment.create({ center: db.center._id, student: db.kid1._id, batch: db.batch._id, roll: 1, monthlyFee: 500 });
  db.enr2 = await Enrollment.create({ center: db.center._id, student: db.kid2._id, batch: db.batch._id, roll: 2, monthlyFee: 500 });

  db.fee1Dec = await Fee.create({
    center: db.center._id, student: db.kid1._id, batch: db.batch._id, enrollment: db.enr1._id, month: "2026-12", amount: 500,
  });
  db.fee1Nov = await Fee.create({
    center: db.center._id, student: db.kid1._id, batch: db.batch._id, enrollment: db.enr1._id, month: "2026-11", amount: 500,
  });
  db.fee2Dec = await Fee.create({
    center: db.center._id, student: db.kid2._id, batch: db.batch._id, enrollment: db.enr2._id, month: "2026-12", amount: 500,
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

test("center admin sets payment numbers with validation", async () => {
  const before = await api("GET", "/api/center", db.admin);
  assert.equal(before.status, 200);
  assert.equal(before.data.center.bkashNumber, "");

  assert.equal((await api("PATCH", "/api/center", db.admin, { bkashNumber: "12345" })).status, 400);
  assert.equal((await api("PATCH", "/api/center", db.admin, { nagadNumber: "02700000000" })).status, 400);
  assert.equal((await api("PATCH", "/api/center", db.admin, { bkashType: "business" })).status, 400);
  assert.equal((await api("PATCH", "/api/center", db.parent1, { bkashNumber: "01711111111" })).status, 403);

  const saved = await api("PATCH", "/api/center", db.admin, {
    bkashNumber: "01711111111",
    bkashType: "personal",
    nagadNumber: "01822222222",
    nagadType: "merchant",
  });
  assert.equal(saved.status, 200);
  const got = await api("GET", "/api/center", db.admin);
  assert.equal(got.data.center.bkashNumber, "01711111111");
  assert.equal(got.data.center.bkashType, "personal");
  assert.equal(got.data.center.nagadNumber, "01822222222");
  assert.equal(got.data.center.nagadType, "merchant");
});

test("a parent sends a payment request, and bad or repeated requests are refused", async () => {
  // Without a number for that method the parent is asked to pay at the center
  const noNagad = await api("PUT", "/api/center", db.admin, {});
  assert.equal(noNagad.status, 404); // wrong method is not a route
  await api("PATCH", "/api/center", db.admin, { nagadNumber: "" });
  const noNumber = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Dec._id, method: "nagad", senderNumber: "01700000000", trxId: "AB12CD34",
  });
  assert.equal(noNumber.status, 400);
  assert.match(noNumber.data.message, /Nagad/);
  await api("PATCH", "/api/center", db.admin, { nagadNumber: "01822222222", nagadType: "merchant" });

  // Only parents send; only for their own child; inputs must be valid
  assert.equal(
    (await api("POST", "/api/payments", db.admin, { feeId: db.fee1Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    403
  );
  assert.equal(
    (await api("POST", "/api/payments", db.parent2, { feeId: db.fee1Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    403
  );
  assert.equal(
    (await api("POST", "/api/payments", db.parent1, { feeId: "bad-id", method: "bkash", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    400
  );
  assert.equal(
    (await api("POST", "/api/payments", db.parent1, { feeId: "000000000000000000000000", method: "bkash", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    404
  );
  assert.equal(
    (await api("POST", "/api/payments", db.parent1, { feeId: db.fee1Dec._id, method: "bank", senderNumber: "01700000000", trxId: "AB12CD34" })).status,
    400
  );
  assert.equal(
    (await api("POST", "/api/payments", db.parent1, { feeId: db.fee1Dec._id, method: "bkash", senderNumber: "12345", trxId: "AB12CD34" })).status,
    400
  );
  assert.equal(
    (await api("POST", "/api/payments", db.parent1, { feeId: db.fee1Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "ab" })).status,
    400
  );

  // Good request: TrxID is trimmed and upper-cased, amount is the due, receiver number is saved
  const sent = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "  ab12cd34 ",
  });
  assert.equal(sent.status, 201);
  assert.equal(sent.data.request.trxId, "AB12CD34");
  assert.equal(sent.data.request.amount, 500);
  assert.equal(sent.data.request.status, "pending");
  assert.equal(sent.data.request.receiverNumber, "01711111111");
  assert.equal(sent.data.request.receiverType, "personal");

  // The fee is not changed before the center approves
  const feeAfter = await Fee.findById(db.fee1Dec._id);
  assert.equal(feeAfter.paid, 0);
  assert.equal(feeAfter.status, "due");
  assert.equal(feeAfter.payments.length, 0);

  // One waiting request per fee
  const again = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "ZZ99ZZ99",
  });
  assert.equal(again.status, 409);

  // Same TrxID (even in other case) cannot be used on another fee in the same center
  const sameTrx = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Nov._id, method: "bkash", senderNumber: "01700000000", trxId: "ab12cd34",
  });
  assert.equal(sameTrx.status, 409);

  // Parent sees the request and the center's payment numbers on the student fees
  const myFees = await api("GET", `/api/fees/student/${db.kid1._id}`, db.parent1);
  assert.equal(myFees.status, 200);
  assert.equal(myFees.data.payTo.bkash.number, "01711111111");
  assert.equal(myFees.data.payTo.nagad.type, "merchant");
  const dec = myFees.data.fees.find((f) => f.month === "2026-12");
  assert.equal(dec.requests.length, 1);
  assert.equal(dec.requests[0].status, "pending");
});

test("admin sees waiting payments and approves them only once", async () => {
  const list = await api("GET", "/api/payments", db.admin);
  assert.equal(list.status, 200);
  assert.equal(list.data.count, 1);
  const req = list.data.requests[0];
  assert.equal(req.student.name, "Kid One");
  assert.equal(req.parent.name, "Parent One");
  assert.equal(req.fee.month, "2026-12");
  assert.equal(req.wasDeclined, false);

  assert.equal((await api("GET", "/api/payments/pending-count", db.admin)).data.count, 1);
  assert.equal((await api("GET", "/api/payments/pending-count", db.parent1)).status, 403);
  assert.equal((await api("GET", "/api/payments", db.parent1)).status, 403);
  assert.equal((await api("GET", "/api/payments?status=bogus", db.admin)).status, 400);

  // Teachers and parents cannot approve or decline
  assert.equal((await api("PATCH", `/api/payments/${req._id}/approve`, db.teacher, { amount: 500 })).status, 403);
  assert.equal((await api("PATCH", `/api/payments/${req._id}/approve`, db.parent1, { amount: 500 })).status, 403);
  assert.equal((await api("PATCH", `/api/payments/${req._id}/decline`, db.parent1, { reason: "x" })).status, 403);

  // Bad amounts are refused, and the request stays pending
  assert.equal((await api("PATCH", `/api/payments/${req._id}/approve`, db.admin, { amount: 0 })).status, 400);
  assert.equal((await api("PATCH", `/api/payments/${req._id}/approve`, db.admin, {})).status, 400);
  const tooMuch = await api("PATCH", `/api/payments/${req._id}/approve`, db.admin, { amount: 600 });
  assert.equal(tooMuch.status, 400);
  assert.match(tooMuch.data.message, /remaining due/);
  assert.equal(await PaymentRequest.countDocuments({ center: db.center._id, status: "pending" }), 1);

  // Approve the amount that really arrived (less than the due): it becomes a part payment
  const ok = await api("PATCH", `/api/payments/${req._id}/approve`, db.admin, { amount: 300 });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.request.status, "approved");
  assert.equal(ok.data.request.recordedAmount, 300);
  assert.equal(ok.data.fee.paid, 300);
  assert.equal(ok.data.fee.status, "partial");

  const fee = await Fee.findById(db.fee1Dec._id);
  assert.equal(fee.paid, 300);
  assert.equal(fee.status, "partial");
  assert.equal(fee.payments.length, 1);
  assert.equal(fee.payments[0].method, "bkash");
  assert.equal(fee.payments[0].note, "TrxID AB12CD34");
  assert.equal(String(fee.payments[0].receivedBy), String(db.admin._id));

  const receipt = await api("GET", `/api/fees/${db.fee1Dec._id}/receipt`, db.admin);
  assert.equal(receipt.status, 200);
  assert.equal(receipt.data.receipt.payment.amount, 300);
  assert.equal(receipt.data.receipt.payment.method, "bkash");
  assert.equal(receipt.data.receipt.fee.due, 200);

  // A second click or another admin cannot record the same payment again
  assert.equal((await api("PATCH", `/api/payments/${req._id}/approve`, db.admin, { amount: 300 })).status, 409);
  assert.equal((await api("PATCH", `/api/payments/${req._id}/decline`, db.admin, { reason: "late" })).status, 409);
  assert.equal((await Fee.findById(db.fee1Dec._id)).paid, 300);
  assert.equal((await api("GET", "/api/payments/pending-count", db.admin)).data.count, 0);
});

test("decline needs a reason and frees the fee and TrxID; cancel frees them too", async () => {
  const sent = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Nov._id, method: "bkash", senderNumber: "01700000000", trxId: "decl01",
  });
  assert.equal(sent.status, 201);
  const id = sent.data.request._id;

  assert.equal((await api("PATCH", `/api/payments/${id}/decline`, db.admin, {})).status, 400);
  assert.equal((await api("PATCH", `/api/payments/${id}/decline`, db.admin, { reason: "   " })).status, 400);

  const declined = await api("PATCH", `/api/payments/${id}/decline`, db.admin, { reason: "TrxID not found in our account" });
  assert.equal(declined.status, 200);
  assert.equal(declined.data.request.status, "declined");
  assert.equal(declined.data.request.reason, "TrxID not found in our account");

  // The fee stays due and the request no longer holds the TrxID or the fee
  const fee = await Fee.findById(db.fee1Nov._id);
  assert.equal(fee.paid, 0);
  assert.equal(fee.status, "due");
  assert.equal(await PaymentRequest.countDocuments({ center: db.center._id, status: "pending" }), 0);

  // The parent sees the reason and can send the same TrxID again; the admin sees a warning flag
  const myFees = await api("GET", `/api/fees/student/${db.kid1._id}`, db.parent1);
  const nov = myFees.data.fees.find((f) => f.month === "2026-11");
  assert.equal(nov.requests[0].status, "declined");
  assert.equal(nov.requests[0].reason, "TrxID not found in our account");

  const resent = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Nov._id, method: "bkash", senderNumber: "01700000000", trxId: "DECL01",
  });
  assert.equal(resent.status, 201);
  const adminList = await api("GET", "/api/payments", db.admin);
  const waiting = adminList.data.requests.find((r) => r._id === resent.data.request._id);
  assert.equal(waiting.wasDeclined, true);

  // Cancel: only the owner can cancel, only while pending, and the money is not refunded by the app
  assert.equal((await api("DELETE", `/api/payments/${waiting._id}`, db.parent2)).status, 403);
  assert.equal((await api("DELETE", "/api/payments/not-an-id", db.parent1)).status, 400);
  assert.equal((await api("DELETE", "/api/payments/000000000000000000000000", db.parent1)).status, 404);
  const cancelled = await api("DELETE", `/api/payments/${waiting._id}`, db.parent1);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.data.request.status, "cancelled");
  assert.equal((await api("DELETE", `/api/payments/${waiting._id}`, db.parent1)).status, 409);

  // After the cancel the same fee and TrxID can be used again, then approved in full
  const third = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Nov._id, method: "nagad", senderNumber: "01700000000", trxId: "DECL01",
  });
  assert.equal(third.status, 201);
  assert.equal(third.data.request.receiverNumber, "01822222222");
  const approved = await api("PATCH", `/api/payments/${third.data.request._id}/approve`, db.admin, { amount: 500 });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.fee.paid, 500);
  assert.equal(approved.data.fee.status, "paid");

  // A fully paid fee accepts no new request
  const onPaid = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Nov._id, method: "nagad", senderNumber: "01700000000", trxId: "PAID01",
  });
  assert.equal(onPaid.status, 400);
  assert.match(onPaid.data.message, /already fully paid/);
});

test("cash paid while a request waits stops the approval and keeps the request pending", async () => {
  // fee1Dec has 200 left. Parent sends a request for it.
  const sent = await api("POST", "/api/payments", db.parent1, {
    feeId: db.fee1Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "CASH01",
  });
  assert.equal(sent.status, 201);
  const id = sent.data.request._id;
  assert.equal(sent.data.request.amount, 200);

  // The parent pays the rest in cash at the office
  assert.equal((await api("POST", `/api/fees/${db.fee1Dec._id}/pay`, db.admin, { amount: 200, method: "cash" })).status, 200);

  // Approving fails clear, and nothing is recorded
  const blocked = await api("PATCH", `/api/payments/${id}/approve`, db.admin, { amount: 200 });
  assert.equal(blocked.status, 409);
  assert.match(blocked.data.message, /already fully paid/);
  assert.match(blocked.data.message, /Decline/);

  const fee = await Fee.findById(db.fee1Dec._id);
  assert.equal(fee.paid, 500);
  assert.equal(fee.status, "paid");
  assert.equal(fee.payments.length, 2); // 300 bKash + 200 cash, no extra payment

  // The request is still pending, so the admin can decline it
  const still = await PaymentRequest.findById(id);
  assert.equal(still.status, "pending");
  assert.equal(still.recordedAmount, undefined);
  assert.equal(still.reviewedBy, undefined);

  const declined = await api("PATCH", `/api/payments/${id}/decline`, db.admin, { reason: "Already paid in cash" });
  assert.equal(declined.status, 200);
  assert.equal(await PaymentRequest.countDocuments({ center: db.center._id, status: "pending" }), 0);
});

test("another center cannot see or check the requests, and backups keep them", async () => {
  const sent = await api("POST", "/api/payments", db.parent2, {
    feeId: db.fee2Dec._id, method: "bkash", senderNumber: "01700000000", trxId: "OTHER1",
  });
  assert.equal(sent.status, 201);
  const id = sent.data.request._id;

  assert.equal((await api("GET", "/api/payments", db.admin2)).data.count, 0);
  assert.equal((await api("GET", "/api/payments/pending-count", db.admin2)).data.count, 0);
  assert.equal((await api("PATCH", `/api/payments/${id}/approve`, db.admin2, { amount: 500 })).status, 404);
  assert.equal((await api("PATCH", `/api/payments/${id}/decline`, db.admin2, { reason: "not ours" })).status, 404);
  assert.equal((await Fee.findById(db.fee2Dec._id)).paid, 0);

  // Backup holds the payment requests, and a restore keeps them
  const backup = await api("GET", "/api/backup", db.admin);
  assert.equal(backup.status, 200);
  assert.equal(backup.data.data.paymentRequests.length, 6);
  assert.equal(backup.data.data.paymentRequests.some((r) => "holdsTrx" in r), true);

  const restored = await api("POST", "/api/backup/restore", db.admin, backup.data);
  assert.equal(restored.status, 200);
  assert.equal(restored.data.restored.paymentRequests, 6);
  assert.equal(await PaymentRequest.countDocuments({ center: db.center._id, status: "pending" }), 1);
  assert.equal((await api("GET", "/api/payments/pending-count", db.admin)).data.count, 1);
  assert.equal((await api("PATCH", `/api/payments/${id}/decline`, db.admin, { reason: "Done" })).status, 200);
});

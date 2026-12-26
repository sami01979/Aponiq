export const PAYMENT_METHODS = ["bkash", "nagad"];

// " 9f7h d2k1 " -> "9F7HD2K1"
export const normalizeTrx = (value) => String(value ?? "").replace(/\s+/g, "").toUpperCase();

// Payment numbers a center shows to parents. A method with no number is left out.
export const payToOf = (center) => {
  const out = {};
  if (center?.bkashNumber) out.bkash = { number: center.bkashNumber, type: center.bkashType || "personal" };
  if (center?.nagadNumber) out.nagad = { number: center.nagadNumber, type: center.nagadType || "personal" };
  return out;
};

// What a center admin or the super admin sees about a center plan payment
// (internal fields such as holdsTrx and reviewer id stay on the server)
export const centerRequestView = (r) => ({
  _id: r._id,
  plan: r.plan,
  amount: r.amount,
  method: r.method,
  receiverNumber: r.receiverNumber,
  receiverType: r.receiverType,
  senderNumber: r.senderNumber,
  trxId: r.trxId,
  status: r.status,
  recordedAmount: r.recordedAmount,
  reason: r.reason || "",
  paidUntil: r.paidUntil || null,
  createdAt: r.createdAt,
  reviewedAt: r.reviewedAt || null,
});

// What a parent sees about their own request
export const parentRequestView = (r) => ({
  _id: r._id,
  fee: r.fee,
  amount: r.amount,
  method: r.method,
  receiverNumber: r.receiverNumber,
  receiverType: r.receiverType,
  senderNumber: r.senderNumber,
  trxId: r.trxId,
  status: r.status,
  recordedAmount: r.recordedAmount,
  reason: r.reason || "",
  createdAt: r.createdAt,
  reviewedAt: r.reviewedAt || null,
});

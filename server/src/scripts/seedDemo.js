// Creates one demo center with staff, parents, students, batches, attendance, fees, exams and notices.
// Run from the server folder:
//   node src/scripts/seedDemo.js            seed (replaces the old demo center, if any)
//   node src/scripts/seedDemo.js --clean    remove the demo center and all its data
//
// Every demo login uses the password: demo1234
//   Admin    01309000001
//   Teachers 01309000002 .. 01309000004
//   Parents  01309000005 .. 01309000010
import mongoose from "mongoose";
import { env } from "../config/env.js";
import Center from "../models/Center.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import Batch from "../models/Batch.js";
import Enrollment from "../models/Enrollment.js";
import Attendance from "../models/Attendance.js";
import Fee from "../models/Fee.js";
import Exam from "../models/Exam.js";
import Announcement from "../models/Announcement.js";

const DEMO_PHONE = "01309000001";
const DEMO_PASSWORD = "demo1234";
const DEMO_CENTER_NAME = "Demo Coaching Center";
const TZ = "Asia/Dhaka";
const CLEAN_ONLY = process.argv.includes("--clean");

if (!env.mongoUri) {
  console.error("Set MONGO_URI in .env");
  process.exit(1);
}

// Date as YYYY-MM-DD in Bangladesh time; offset is in days from today
const dhakaDay = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", { timeZone: TZ });

// "YYYY-MM" for the current month plus offsetMonths
const monthShift = (offsetMonths = 0) => {
  const [y, m] = dhakaDay().slice(0, 7).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offsetMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// A date inside the given month (Bangladesh time)
const dayInMonth = (month, day) => {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dd = Math.min(day, last);
  return new Date(`${month}-${String(dd).padStart(2, "0")}T10:30:00+06:00`);
};

const DAY_BY_INDEX = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const dayKey = (dateStr) => DAY_BY_INDEX[new Date(`${dateStr}T12:00:00Z`).getUTCDay()];

// Same sequence every run, so the demo data is stable
let seed = 20261224;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));

const findDemoCenter = async () => {
  const admin = await User.findOne({ phone: DEMO_PHONE });
  if (!admin) return null;
  const center = admin.center ? await Center.findById(admin.center) : null;
  if (!center || center.name !== DEMO_CENTER_NAME) {
    console.error(`Phone ${DEMO_PHONE} already belongs to another account (${center?.name || "no center"}).`);
    console.error("The demo script will not touch it. Change DEMO_PHONE in seedDemo.js to another number.");
    return "CONFLICT";
  }
  return center;
};

const cleanDemo = async (center) => {
  const cid = center._id;
  await Promise.all([
    Announcement.deleteMany({ center: cid }),
    Exam.deleteMany({ center: cid }),
    Fee.deleteMany({ center: cid }),
    Attendance.deleteMany({ center: cid }),
    Enrollment.deleteMany({ center: cid }),
    Batch.deleteMany({ center: cid }),
    Student.deleteMany({ center: cid }),
    User.deleteMany({ center: cid }),
  ]);
  await center.deleteOne();
};

await mongoose.connect(env.mongoUri);

const existing = await findDemoCenter();
if (existing === "CONFLICT") {
  await mongoose.disconnect();
  process.exit(1);
}

if (CLEAN_ONLY) {
  if (existing) {
    await cleanDemo(existing);
    console.log("Demo center and all its data were removed.");
  } else {
    console.log("No demo center found. Nothing to remove.");
  }
  await mongoose.disconnect();
  process.exit(0);
}

if (existing) await cleanDemo(existing);

// ---------- center and people ----------
const center = await Center.create({
  name: DEMO_CENTER_NAME,
  phone: DEMO_PHONE,
  address: "House 12, Road 5, Dhanmondi, Dhaka 1205",
  status: "active",
  plan: "standard",
  subscriptionEndsAt: new Date(Date.now() + 60 * 86400000),
  notes: "Demo data created by seedDemo.js",
});

const makeUser = (name, phone, role, extra = {}) =>
  User.create({ center: center._id, name, phone, password: DEMO_PASSWORD, role, ...extra });

const admin = await makeUser("Demo Admin", DEMO_PHONE, "admin", { email: "admin@demo.test" });

const rafiq = await makeUser("Rafiq Ahmed", "01309000002", "teacher", { email: "rafiq@demo.test" });
const nusrat = await makeUser("Nusrat Jahan", "01309000003", "teacher", { email: "nusrat@demo.test" });
const tanvir = await makeUser("Tanvir Hasan", "01309000004", "teacher", { email: "tanvir@demo.test" });

const parents = [];
for (const [i, name] of [
  "Abdul Karim",
  "Shirin Akter",
  "Kamal Hossain",
  "Rina Begum",
  "Jashim Uddin",
  "Farida Yasmin",
].entries()) {
  parents.push(await makeUser(name, `013090000${String(5 + i).padStart(2, "0")}`, "parent"));
}

const studentInfo = [
  ["Ayaan Rahman", "male"],
  ["Sadia Islam", "female"],
  ["Tanjim Ahmed", "male"],
  ["Mim Akter", "female"],
  ["Rafi Hossain", "male"],
  ["Anika Tahsin", "female"],
  ["Sajid Hasan", "male"],
  ["Maliha Rahman", "female"],
  ["Arif Chowdhury", "male"],
  ["Sumaiya Akter", "female"],
  ["Naim Islam", "male"],
  ["Rukaiya Sultana", "female"],
];

const students = [];
for (let i = 0; i < studentInfo.length; i++) {
  const [name, gender] = studentInfo[i];
  students.push(
    await Student.create({
      center: center._id,
      studentId: `STU-${String(i + 1).padStart(4, "0")}`,
      name,
      gender,
      dob: new Date(Date.UTC(2009 + int(0, 2), int(0, 11), int(1, 28))),
      phone: `018${String(10000000 + i * 137).slice(0, 8)}`,
      address: "Dhanmondi, Dhaka",
      parents: [parents[Math.floor(i / 2)]._id],
    })
  );
}

// ---------- batches and timetable ----------
const batch1 = await Batch.create({
  center: center._id,
  name: "Class 9 Math",
  subject: "Mathematics",
  teacher: rafiq._id,
  days: ["sat", "mon", "wed"],
  startTime: "16:00",
  endTime: "18:00",
  monthlyFee: 1200,
  slots: [
    { subject: "Algebra", teacher: rafiq._id, days: [], startTime: "16:00", endTime: "17:00" },
    { subject: "Geometry", teacher: nusrat._id, days: [], startTime: "17:00", endTime: "18:00" },
  ],
});
const batch2 = await Batch.create({
  center: center._id,
  name: "Class 10 Science",
  subject: "Science",
  teacher: nusrat._id,
  days: ["sun", "tue", "thu"],
  startTime: "17:00",
  endTime: "19:00",
  monthlyFee: 1500,
  slots: [
    { subject: "Physics", teacher: nusrat._id, days: [], startTime: "17:00", endTime: "18:00" },
    { subject: "Chemistry", teacher: tanvir._id, days: [], startTime: "18:00", endTime: "19:00" },
  ],
});
const batch3 = await Batch.create({
  center: center._id,
  name: "HSC English",
  subject: "English",
  teacher: tanvir._id,
  days: ["sat", "tue", "thu"],
  startTime: "10:00",
  endTime: "11:30",
  monthlyFee: 1000,
  slots: [
    { subject: "Grammar", teacher: tanvir._id, days: [], startTime: "10:00", endTime: "10:45" },
    { subject: "Writing", teacher: tanvir._id, days: [], startTime: "10:45", endTime: "11:30" },
  ],
});
const batches = [batch1, batch2, batch3];

// ---------- enrollments; roll numbers follow the order in each list ----------
const enrollPlan = [
  [batch1, [0, 1, 2, 3, 4, 5]],
  [batch2, [4, 5, 6, 7, 8, 9]],
  [batch3, [0, 1, 2, 10, 11]],
];

const joinedAt = new Date(Date.now() - 45 * 86400000);
const enrollments = [];
for (const [batch, indexes] of enrollPlan) {
  for (let roll = 0; roll < indexes.length; roll++) {
    enrollments.push(
      await Enrollment.create({
        center: center._id,
        student: students[indexes[roll]]._id,
        batch: batch._id,
        roll: roll + 1,
        monthlyFee: batch.monthlyFee,
        status: "active",
        joinedAt,
      })
    );
  }
}

// ---------- attendance for the last 21 days, on days the batch runs ----------
let attendanceCount = 0;
for (const batch of batches) {
  const roster = enrollments.filter((e) => String(e.batch) === String(batch._id));
  for (let offset = 20; offset >= 0; offset--) {
    const date = dhakaDay(-offset);
    if (!batch.days.includes(dayKey(date))) continue;
    const records = roster.map((e) => {
      const n = rand();
      return { student: e.student, status: n < 0.85 ? "present" : n < 0.95 ? "absent" : "late" };
    });
    await Attendance.create({ center: center._id, batch: batch._id, date, records, markedBy: batch.teacher });
    attendanceCount++;
  }
}

// ---------- fees: last month fully paid, this month a mix of paid, part paid and due ----------
const prevMonth = monthShift(-1);
const thisMonth = monthShift(0);
const todayDay = Number(dhakaDay().slice(8, 10));
const thisMonthPaidDay = dayInMonth(thisMonth, Math.min(6, todayDay));
const METHODS = ["cash", "bkash", "nagad", "bank"];
let feeCount = 0;

for (let i = 0; i < enrollments.length; i++) {
  const e = enrollments[i];
  const amount = e.monthlyFee;
  const method = METHODS[i % METHODS.length];

  // Last month: fully paid (two payments for every third student)
  const prevPayments =
    i % 3 === 0
      ? [
          { amount: Math.round(amount * 0.6), method, receivedBy: admin._id, paidAt: dayInMonth(prevMonth, 4) },
          {
            amount: amount - Math.round(amount * 0.6),
            method: "cash",
            receivedBy: admin._id,
            paidAt: dayInMonth(prevMonth, 14),
          },
        ]
      : [{ amount, method, receivedBy: admin._id, paidAt: dayInMonth(prevMonth, 8) }];

  await Fee.create({
    center: center._id,
    student: e.student,
    batch: e.batch,
    enrollment: e._id,
    month: prevMonth,
    amount,
    paid: amount,
    status: "paid",
    payments: prevPayments,
  });
  feeCount++;

  // This month: 6 of every 12 paid, 3 part paid, 3 due
  const kind = i % 12;
  let paid = 0;
  let payments = [];
  if (kind < 6) {
    paid = amount;
    payments = [{ amount, method, receivedBy: admin._id, paidAt: thisMonthPaidDay }];
  } else if (kind < 9) {
    paid = Math.round(amount * 0.5);
    payments = [{ amount: paid, method, receivedBy: admin._id, paidAt: thisMonthPaidDay, note: "Part payment" }];
  }

  await Fee.create({
    center: center._id,
    student: e.student,
    batch: e.batch,
    enrollment: e._id,
    month: thisMonth,
    amount,
    paid,
    status: paid >= amount ? "paid" : paid > 0 ? "partial" : "due",
    payments,
  });
  feeCount++;
}

// ---------- exams: two tests per batch with marks ----------
const examDefs = [
  { name: "Monthly Test", date: dhakaDay(-14) },
  { name: "Model Test", date: dhakaDay(-4) },
];
let examCount = 0;

for (const batch of batches) {
  const roster = enrollments.filter((e) => String(e.batch) === String(batch._id));
  for (const def of examDefs) {
    const results = roster.map((e, idx) => {
      if (def.name === "Monthly Test" && idx === roster.length - 1) {
        return { student: e.student, marks: null, absent: true };
      }
      return { student: e.student, marks: int(42, 98), absent: false };
    });
    await Exam.create({
      center: center._id,
      batch: batch._id,
      name: def.name,
      date: def.date,
      totalMarks: 100,
      passMarks: 33,
      results,
      createdBy: batch.teacher,
    });
    examCount++;
  }
}

// ---------- announcements ----------
await Announcement.create([
  {
    center: center._id,
    title: "Welcome to Demo Coaching Center",
    body: "Classes follow the timetable on each batch page. Please contact the office for any question.",
    audience: "all",
    createdBy: admin._id,
  },
  {
    center: center._id,
    title: "Parent-teacher meeting on Friday",
    body: "The parent-teacher meeting will start at 5 pm at the center. Please bring your child's report card.",
    audience: "parents",
    createdBy: admin._id,
  },
  {
    center: center._id,
    title: "New timetable for Class 9 Math",
    body: "From next week, Geometry class moves to 5 pm every Saturday.",
    audience: "parents",
    batch: batch1._id,
    createdBy: admin._id,
  },
  {
    center: center._id,
    title: "Please submit exam question papers",
    body: "Send the Model Test question papers to the office by Thursday.",
    audience: "teachers",
    createdBy: admin._id,
  },
]);

console.log("");
console.log("Demo center is ready: " + DEMO_CENTER_NAME);
console.log(`  Center status: active, plan: standard, paid until ${center.subscriptionEndsAt.toISOString().slice(0, 10)}`);
console.log(`  Teachers: 3, parents: ${parents.length}, students: ${students.length}, batches: ${batches.length}`);
console.log(`  Enrollments: ${enrollments.length}, attendance days: ${attendanceCount}, fee records: ${feeCount}, exams: ${examCount}, notices: 4`);
console.log("");
console.log(`All demo logins use the password: ${DEMO_PASSWORD}`);
console.log(`  Center admin   ${DEMO_PHONE}`);
console.log(`  Teachers       ${rafiq.phone}, ${nusrat.phone}, ${tanvir.phone}`);
console.log(`  Parents        ${parents[0].phone} .. ${parents[parents.length - 1].phone}`);
console.log("");
console.log("To remove the demo data later: node src/scripts/seedDemo.js --clean");

await mongoose.disconnect();

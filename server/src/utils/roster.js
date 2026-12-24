import Enrollment from "../models/Enrollment.js";
import Student from "../models/Student.js";

// Ids of students who are active (not deactivated) and enrolled in the given batch(es)
export const activeStudentIds = async (center, batchIds) => {
  const batches = [].concat(batchIds);
  const enrolled = await Enrollment.distinct("student", {
    center,
    batch: { $in: batches },
    status: "active",
  });
  return Student.find({ center, _id: { $in: enrolled }, isActive: true }).distinct("_id");
};

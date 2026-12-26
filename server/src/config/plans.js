// What each plan includes. null students means no student limit.
export const PLANS = {
  basic: { label: "Basic", price: 750, maxStudents: 50, maxBatches: 4, messages: false },
  standard: { label: "Standard", price: 1500, maxStudents: 150, maxBatches: 8, messages: true },
  pro: { label: "Pro", price: 3000, maxStudents: null, maxBatches: 35, messages: true },
};

export const PLAN_KEYS = Object.keys(PLANS);

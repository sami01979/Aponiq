// Date in Bangladesh time as YYYY-MM-DD. offset = days ago. Same day the server uses.
export const dhakaDay = (offset = 0) =>
  new Date(Date.now() - offset * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

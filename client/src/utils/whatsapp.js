// Build a WhatsApp click-to-chat link. Bangladesh numbers like 013... become 88013...
export const waHref = (phone, text = "") => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = `88${digits}`;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

// Share text on WhatsApp without a fixed number (the user picks the chat)
export const waShareHref = (text = "") => `https://wa.me/?text=${encodeURIComponent(text)}`;

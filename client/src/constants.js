export const CATEGORIES = [
  "Network",
  "Hardware",
  "Software",
  "Account/Access",
  "Email"
];

export const PRIORITIES = ["Low", "Medium", "High", "Urgent"];

export const STATUSES = [
  "Open",
  "Assigned",
  "In Progress",
  "Resolved",
  "Closed"
];

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

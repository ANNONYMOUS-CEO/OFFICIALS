export const JOB_TYPES: [string, string][] = [
  ["full-time", "Full time"], ["part-time", "Part time"], ["contract", "Contract"], ["internship", "Internship"], ["gig", "One-off job"],
];
export const typeLabel = (t: string) => JOB_TYPES.find(([v]) => v === t)?.[1] || t;
export const APP_STATUS: Record<string, string> = { new: "Sent", shortlisted: "Shortlisted", rejected: "Not selected", hired: "Hired" };

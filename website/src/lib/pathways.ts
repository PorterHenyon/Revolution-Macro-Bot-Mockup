// Suggested pathways are guidance. Reporting lines and openings come from the database.
export const pathways = [
  { id: "moderation", title: "Moderation", stages: [["trial-mod"], ["moderator"], ["sr-moderator"], ["head-moderator"]], note: "Trial Mod is a supervised training stage." },
  { id: "support", title: "Support", stages: [["support-staff"], ["sr-support-staff"], ["head-support-staff"]], note: "Advanced cases and documentation usually come before leading the department." },
  { id: "bss", title: "BSS Helper", stages: [["bss-helper"], ["head-bss-helper"]], note: "Game knowledge and the ability to guide other helpers." },
  { id: "engineering", title: "Engineering", stages: [["junior-developer"], ["lead-developer"]], note: "Based on demonstrated work and what the project needs." },
  { id: "management", title: "Management", stages: [[], ["head-moderator", "head-support-staff", "head-bss-helper"], ["head-of-staff", "head-of-operations"]], note: "Department experience, then department leadership, then wider management where appropriate." },
];

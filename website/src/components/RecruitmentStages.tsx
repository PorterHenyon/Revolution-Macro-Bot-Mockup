import { Timeline } from "./ui";

export function RecruitmentStages() {
  return <Timeline stages={[
    ["Explore", "Read the role and department pages to understand the work and who you would report to."],
    ["Apply", "Submit an application to an open listing. You need an account with a confirmed email address."],
    ["Application Review", "Authorized reviewers for that department read it. People make the decisions; applications are not rejected by an automated AI assessment."],
    ["Interview or Evaluation", "Some positions include a conversation or a practical exercise. It is not guaranteed for every application or position."],
    ["Decision", "Your status is updated in your account. No response time is promised unless the listing states one."],
    ["Onboarding", "Accepted applicants receive an overview of the role, its expectations, training and a point of contact. Any agreements are handled privately, not on this website."],
  ]} />;
}

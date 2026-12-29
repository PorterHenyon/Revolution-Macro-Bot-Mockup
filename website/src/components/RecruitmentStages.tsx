import { Timeline } from "./ui";

export function RecruitmentStages() {
  return <Timeline stages={[
    ["Explore", "Read what the team does and what the listing asks for."],
    ["Apply", "Submit an application to an open listing. You need an account with a confirmed email address."],
    ["Application Review", "Someone on the team who handles recruitment reads it. People make the decisions; applications are not rejected by an automated AI assessment."],
    ["Interview or Evaluation", "Some positions include a conversation or a practical exercise. It is not guaranteed for every application or position."],
    ["Decision", "Your status is updated in your account. No response time is promised unless the listing states one."],
    ["Onboarding", "Accepted applicants receive an overview of the role, its expectations, training and a point of contact. Any agreements are handled privately, not on this website."],
  ]} />;
}

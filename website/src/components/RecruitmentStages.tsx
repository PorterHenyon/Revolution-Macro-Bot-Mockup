import { Timeline } from "./ui";

export function RecruitmentStages() {
  return <Timeline stages={[
    ["Explore", "Read what the team does and what the application asks for."],
    ["Apply", "Fill in the form for the team you want to join. Answer honestly and in your own words."],
    ["Application Review", "Someone on the team who handles recruitment reads it. People make the decisions; applications are not rejected by an automated AI assessment."],
    ["Interview or Evaluation", "Some positions include a conversation or a practical exercise. It is not guaranteed for every application or position."],
    ["Decision", "If you're picked, the team contacts you on Discord. Please don't message people to ask for a review."],
    ["Onboarding", "Accepted applicants receive an overview of the role, its expectations, training and a point of contact. Any agreements are handled privately, not on this website."],
  ]} />;
}

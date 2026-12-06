// Fixed demo data for 07-ib-link: two real cards side by side in Aniruddh's Profile Builder plan
// (film-out/reference/student-builder-plan-desktop.png, "Next · This term" and "Later · Before you
// apply"). The publication card's own reason "Can grow out of your Extended Essay" is the link.
export const EE = {
  kicker: ["Super-curriculars", "Your own work"] as const,
  title: "Choose an Extended Essay question that could become a paper for the National High School Journal of Science",
  aim: "Aim to finish by 14 Feb 2027", effort: "About 8 hours",
  why: ["Follows on from Economics", "A research question chosen early leaves time to publish before you apply"],
};
export const PUB = {
  kicker: ["Super-curriculars", "Publication"] as const,
  title: "National High School Journal of Science: original research",
  aim: "Aim to finish by 25 Apr 2027", effort: "About 60 hours · Free",
  why: ["In your subject area: Economics", "Strengthens super-curriculars, one of your biggest gaps", "Your meeting notes mention economics", "Your Compass shows you enjoy investigating", "Can grow out of your Extended Essay"],
  link: 4, // index of the reason that ties it to the EE
};
export const LABEL = "Built for the IB"; // the storyboard's on-screen label, set as an app heading

import { MockAnalysis } from "../../types";

export const MOCK_ANALYSIS: MockAnalysis = {
  summary:
    "Turnout was strong: 74% of registrants showed up, above the typical 60–70% range for free events. Most attendees were aged 25–34, and Email drove the largest share of check-ins.",
  size: {
    registrations: 413,
    checkIns: 306,
    checkInRate: "74% of registered",
    noShows: 107,
    noShowRate: "26%",
  },
  demographics: {
    age: "25–34",
    gender: "Mixed",
    location: "Various",
  },
  revenue: {
    type: "free",
  },
};
export type EventRow = {
  id: string;
  organizationId?: string;
  name: string;
  eventType: string;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  location: string;
  expectedAttendance?: number;
  targetAttendance: number;
  expectedFounders?: number | null;
  expectedInvestors?: number | null;
  expectedMentors?: number | null;
  expectedStudents?: number | null;
  expectedOthers?: number | null;
  status: string;
  isPublic: boolean;
  registrationUrl: string | null;
  ticketPrice: number | null;
  currency: string | null;
  _count: { attendees: number };
};

// "checking" is the first look for an analysis already saved with the event
export type AnalysisState = "checking" | "idle" | "loading" | "error" | "done";

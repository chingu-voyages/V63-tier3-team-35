export type EventRow = {
  id: string;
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

export type AnalysisState = "idle" | "loading" | "error" | "done";

export type MockAnalysis = {
  summary: string;
  size: {
    registrations: number;
    checkIns: number;
    checkInRate: string;
    noShows: number;
    noShowRate: string;
  };
  demographics: {
    age: string;
    gender: string;
    location: string;
  };
  revenue:
    | {
        type: "paid";
        gross: string;
        tickets: string;
        avgTicket: string;
        refunds: string;
        refundOrders: string;
      }
    | { type: "free" };
};
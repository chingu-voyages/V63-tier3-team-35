import { useState } from "react";

export const SOURCE_LABELS: Record<string, string> = {
  EMAIL: "Email",
  SOCIAL_MEDIA: "Social media",
  REFERRAL: "Referral",
  WEBSITE: "Website",
  OTHER: "Other",
  UNKNOWN: "Unknown",
};

export type ChannelResult = {
  channel: string;
  registered: number;
  attended: number;
};

export const MOCK_DATA: ChannelResult[] = [
  { channel: "EMAIL", registered: 42, attended: 34 },
  { channel: "SOCIAL_MEDIA", registered: 31, attended: 19 },
  { channel: "REFERRAL", registered: 24, attended: 20 },
  { channel: "WEBSITE", registered: 18, attended: 11 },
  { channel: "OTHER", registered: 9, attended: 5 },
  { channel: "UNKNOWN", registered: 6, attended: 2 },
];

export const usePromotionalSource = () => {
  const [data, setData] = useState<ChannelResult[]>(MOCK_DATA);
  // TODO: Fetch promotional source data from the API and replace MOCK_DATA

  return { data, error: false };
};

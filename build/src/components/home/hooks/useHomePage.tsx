import { useRouter } from "next/navigation";
import type { GuestAccessFormValues } from "@/components/home/GuestAccessForm";
import { startGuestSession } from "@/components/home/actions";

export const useHomePage = () => {
  const router = useRouter();

  /** Resolves to an error message, or null once the guest is on their way */
  const handleSubmit = async (
    data: GuestAccessFormValues,
  ): Promise<string | null> => {
    // The session cookie set here is what lets the guest into /events
    const result = await startGuestSession(data);
    if (!result.ok) return result.message;

    // Display preferences only (sample data on or off); access is the cookie
    localStorage.setItem("guestOrganizer", JSON.stringify(data));
    router.push("/events");
    return null;
  };

  return {
    handleSubmit,
  };
};

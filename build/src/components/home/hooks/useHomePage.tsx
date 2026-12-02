import { useRouter } from "next/navigation";
import type { GuestAccessFormValues } from "@/components/home/GuestAccessForm";

export const useHomePage = () => {
  const router = useRouter();

  const handleSubmit = (data: GuestAccessFormValues) => {
    localStorage.setItem("guestOrganizer", JSON.stringify(data));
    router.push("/events?mode=guest");
  };

  return {
    handleSubmit,
  };
};

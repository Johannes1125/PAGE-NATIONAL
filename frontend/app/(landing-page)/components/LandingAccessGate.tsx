"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LandingAccessGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    const payloadStr = localStorage.getItem("page_user_payload");

    if (!payloadStr) {
      return;
    }

    try {
      const payload = JSON.parse(payloadStr);
      if (payload?.role !== "admin") {
        router.replace(payload?.role === "organization" ? "/org-dashboard" : "/member-login");
      }
    } catch (error) {
      console.error(error);
      localStorage.removeItem("page_user_token");
      localStorage.removeItem("page_user_payload");
    }
  }, [router]);

  return children;
}

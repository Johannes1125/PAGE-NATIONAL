"use client";

import { usePathname } from "next/navigation";
import AdminSidebarLayout from "./components/AdminSidebarLayout";
import { sectionName } from "./components/AdminSidebar";

export default function AdminError({ unstable_retry }: { unstable_retry: () => void }) {
  const title = sectionName(usePathname());
  return (
    <AdminSidebarLayout pageClassName="admin-dashboard" mainClassName="admin-main" title={title} subtitle="">
      <div className="admin-load-error" role="alert">
        <p>Couldn’t load {title}. Try again or choose another section.</p>
        <button type="button" onClick={unstable_retry}>Try again</button>
      </div>
    </AdminSidebarLayout>
  );
}

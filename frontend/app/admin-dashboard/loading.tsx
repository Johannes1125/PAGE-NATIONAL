"use client";

import { usePathname } from "next/navigation";
import { sectionName } from "./components/AdminSidebar";
import AdminSidebarLayout from "./components/AdminSidebarLayout";
import AdminTypewriterLoader from "../lib/admin-loader/AdminTypewriterLoader";

export default function Loading() {
  const pathname = usePathname();
  return (
    <AdminSidebarLayout pageClassName="admin-dashboard" mainClassName="admin-main"
      title={sectionName(pathname)} subtitle="Loading…">
      <AdminTypewriterLoader label={`Loading ${sectionName(pathname)}...`} />
    </AdminSidebarLayout>
  );
}

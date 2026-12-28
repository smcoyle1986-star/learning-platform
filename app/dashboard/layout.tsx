import { Suspense } from "react";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import DashboardWorkspace from "@/components/dashboard/workspace/DashboardWorkspace";
import { createPrivateMetadata, PAGE_CONTENT } from "@/lib/seo/page-content";
export const metadata = createPrivateMetadata(PAGE_CONTENT.dashboard.title, PAGE_CONTENT.dashboard.description);
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div>Loading My Page…</div>}><DashboardWorkspace resourcesEnabled={resourceLibraryEnabledOnServer()}>{children}</DashboardWorkspace></Suspense>;
}

import { notFound } from "next/navigation";
import { createPrivateMetadata } from "@/lib/seo/page-content";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import ClassesDashboard from "./ClassesDashboard";

export const metadata = createPrivateMetadata("My Classes", "Manage weekly spelling and writing progress for each class.");

export default function MyClassesPage() {
  if (!resourceLibraryEnabledOnServer()) notFound();
  return <ClassesDashboard />;
}

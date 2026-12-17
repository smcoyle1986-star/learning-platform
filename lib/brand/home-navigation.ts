export const freeResourcesPath = "/free-resources";

export const navigationLinks = [
  { label: "Build a lesson", href: "/flashcards" },
  { label: "Free Resources", href: freeResourcesPath },
  { label: "Free Games", href: "/games" },
  { label: "My Page", href: "/dashboard" },
];

export const moreLinks = [
  { label: "Classroom", href: "/flashcards/classroom" },
  { label: "Worksheets", href: "/worksheets" },
  { label: "Printables", href: "/printables" },
  { label: "Lesson Plans", href: "/lessons" },
  { label: "My Uploads", href: "/creator" },
  { label: "Community", href: "/teacher/community" },
  { label: "ESL Topics", href: "/topics" },
];

export function isFreeResourcesRoute(pathname: string | null) {
  return pathname === freeResourcesPath || pathname?.startsWith(`${freeResourcesPath}/`) === true;
}

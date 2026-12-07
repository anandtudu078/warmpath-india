import "server-only";
import { cacheLife } from "next/cache";
import { buildGlobalDirectoryPreviews } from "@/lib/contact-preview";
import { getCuratedDirectoryPreviews } from "@/lib/curated-contacts";

async function getCachedGlobalDirectoryPreviews() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });

  if (!process.env.DATABASE_URL) throw new Error("Global contact directory is unavailable");

  const { prisma } = await import("@/lib/prisma");
  const contacts = await prisma.contact.findMany({
    where: {
      ownerUserId: null,
      company: { not: "" },
      role: { not: "" },
      NOT: [
        { email: { endsWith: "@example.com", mode: "insensitive" } },
        { email: { endsWith: "@gmail.com", mode: "insensitive" } },
        { email: { endsWith: "@gmail.co.in", mode: "insensitive" } },
        { email: { endsWith: "@googlemail.com", mode: "insensitive" } },
        { email: { endsWith: "@yahoo.com", mode: "insensitive" } },
        { email: { endsWith: "@yahoo.co.in", mode: "insensitive" } },
        { email: { endsWith: "@outlook.com", mode: "insensitive" } },
        { email: { endsWith: "@hotmail.com", mode: "insensitive" } },
        { email: { endsWith: "@live.com", mode: "insensitive" } },
        { email: { endsWith: "@icloud.com", mode: "insensitive" } },
        { email: { endsWith: "@me.com", mode: "insensitive" } },
        { email: { endsWith: "@proton.me", mode: "insensitive" } },
        { email: { endsWith: "@protonmail.com", mode: "insensitive" } },
        { email: { endsWith: "@aol.com", mode: "insensitive" } },
        { email: { endsWith: "@gmx.com", mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      role: true,
      company: true,
      location: true,
      industry: true,
      skills: true,
      email: true,
      mxValid: true,
    },
    orderBy: [
      { mxValid: { sort: "desc", nulls: "last" } },
      { updatedAt: "desc" },
    ],
    take: 64,
  });

  if (contacts.length === 0) return getCuratedDirectoryPreviews();
  const previews = buildGlobalDirectoryPreviews(contacts);
  return previews.length > 0 ? previews : getCuratedDirectoryPreviews();
}

export async function getGlobalDirectoryPreviews() {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return getCuratedDirectoryPreviews();
  }

  try {
    return await getCachedGlobalDirectoryPreviews();
  } catch {
    return getCuratedDirectoryPreviews();
  }
}
import "server-only";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { buildGlobalDirectoryPreviews } from "@/lib/contact-preview";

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
      NOT: { email: { endsWith: "@example.com", mode: "insensitive" } },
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
    take: 16,
  });

  if (contacts.length === 0) throw new Error("Global contact directory is empty");
  const previews = buildGlobalDirectoryPreviews(contacts);
  if (previews.length === 0) throw new Error("Global contact directory has no previewable contacts");
  return previews;
}

export async function getGlobalDirectoryPreviews() {
  try {
    return await getCachedGlobalDirectoryPreviews();
  } catch {
    await connection();
    return [];
  }
}
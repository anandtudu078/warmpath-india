import "server-only";
import { unstable_cache } from "next/cache";
import { buildGlobalDirectoryPreviews } from "@/lib/contact-preview";

const getCachedGlobalDirectoryPreviews = unstable_cache(
  async () => {
    if (!process.env.DATABASE_URL) return [];

    try {
      const { prisma } = await import("@/lib/prisma");
      const contacts = await prisma.contact.findMany({
        where: {
          ownerUserId: null,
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
        orderBy: { updatedAt: "desc" },
        take: 16,
      });

      return buildGlobalDirectoryPreviews(contacts);
    } catch {
      return [];
    }
  },
  ["landing-global-contact-previews"],
  { revalidate: 3600 },
);

export async function getGlobalDirectoryPreviews() {
  return getCachedGlobalDirectoryPreviews();
}
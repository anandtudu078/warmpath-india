import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isNextPrerenderControlSignal } from "@/lib/next-prerender-control";

export async function getApiSession() {
  try {
    return await getServerSession(authOptions);
  } catch (error) {
    if (isNextPrerenderControlSignal(error)) throw error;
    console.error("API session lookup failed.", error);
    return null;
  }
}
import { createHash } from "node:crypto";
import { request as httpsRequest } from "node:https";
import { resolve4, resolveMx } from "node:dns/promises";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import {
  detectMxProvider,
  generateEmailCandidates,
  isPublicIPv4,
  sanitizeEmailDomain,
} from "@/lib/email-discovery";

const MAX_REQUEST_BYTES = 10_000;
const MAX_PAGE_BYTES = 128 * 1024;
const WEBSITE_TIMEOUT_MS = 2_500;
const GRAVATAR_TIMEOUT_MS = 2_000;
const EMAIL_PATTERN = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

type DiscoveryCandidate = {
  email: string;
  pattern: string;
  confidence: number;
  mxValid: boolean;
  provider: string;
  signals: string[];
};

function readPublicPage(domain: string, address: string, path: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), WEBSITE_TIMEOUT_MS);

  return new Promise<string>((resolve) => {
    let settled = false;
    const finish = (text: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(text);
    };

    const outgoingRequest = httpsRequest({
      hostname: address,
      family: 4,
      port: 443,
      servername: domain,
      method: "GET",
      path,
      signal: controller.signal,
      headers: {
        Host: domain,
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.8",
        "Accept-Encoding": "identity",
        "User-Agent": "WarmPath-EmailDiscovery/1.0",
      },
    }, (response) => {
      const contentType = response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
      const allowedContentType = contentType === "text/html" || contentType === "application/xhtml+xml" || contentType === "text/plain";

      if (response.statusCode !== 200 || !allowedContentType) {
        response.resume();
        finish("");
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      response.on("data", (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buffer.length;

        if (totalBytes > MAX_PAGE_BYTES) {
          response.destroy();
          finish("");
          return;
        }

        chunks.push(buffer);
      });
      response.on("end", () => finish(Buffer.concat(chunks).toString("utf8")));
      response.on("error", () => finish(""));
    });

    outgoingRequest.on("error", () => finish(""));
    outgoingRequest.end();
  });
}

async function getPublicSiteText(domain: string) {
  try {
    const address = (await resolve4(domain)).find(isPublicIPv4);

    if (!address) {
      return "";
    }

    const pages = await Promise.all([
      readPublicPage(domain, address, "/"),
      readPublicPage(domain, address, "/contact"),
    ]);

    return pages.join("\n");
  } catch {
    return "";
  }
}

function emailsFoundIn(text: string, domain: string) {
  const found = new Set<string>();

  for (const match of text.matchAll(EMAIL_PATTERN)) {
    const email = match[0].toLowerCase().replace(/[.,;:!?)}\]]+$/, "");
    if (email.split("@")[1] === domain) {
      found.add(email);
    }
  }

  return found;
}

async function hasGravatar(email: string) {
  const hash = createHash("md5").update(email.trim().toLowerCase()).digest("hex");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GRAVATAR_TIMEOUT_MS);

  try {
    const response = await fetch(`https://www.gravatar.com/avatar/${hash}?d=404`, {
      method: "GET",
      headers: {
        Accept: "image/avif,image/webp,image/png,image/*;q=0.8",
        "User-Agent": "WarmPath-EmailDiscovery/1.0",
      },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });

    await response.body?.cancel();
    return response.status === 200;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to discover email patterns." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "The discovery request is too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "The discovery request is too large." }, { status: 413 });
    }
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Send valid JSON with firstName, lastName, and domain." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Send valid JSON with firstName, lastName, and domain." }, { status: 400 });
  }

  const record = payload as Record<string, unknown>;
  const firstName = typeof record.firstName === "string" ? record.firstName.trim().slice(0, 100) : "";
  const lastName = typeof record.lastName === "string" ? record.lastName.trim().slice(0, 100) : "";
  const domain = sanitizeEmailDomain(record.domain);
  const role = typeof record.role === "string" ? record.role.trim().slice(0, 200) : "";
  const company = typeof record.company === "string" ? record.company.trim().slice(0, 200) : "";

  if (!firstName || !lastName || !domain) {
    return NextResponse.json({ error: "Enter a first name, last name, and a valid public company domain." }, { status: 400 });
  }

  const generatedCandidates = generateEmailCandidates(firstName, lastName, domain);
  if (generatedCandidates.length === 0) {
    return NextResponse.json({ error: "Those names could not be used to create email patterns." }, { status: 400 });
  }
  const emails = generatedCandidates.map(({ email }) => email);

  const mxRecords = await resolveMx(domain).catch(() => []);
  const validMxRecords = mxRecords.filter((record) => record.exchange && record.exchange !== ".");
  const mxValid = validMxRecords.length > 0;
  const provider = detectMxProvider(validMxRecords.map((record) => record.exchange));
  const [siteText, gravatarSignals] = await Promise.all([
    getPublicSiteText(domain),
    Promise.all(emails.map((email) => hasGravatar(email))),
  ]);
  const publicEmails = emailsFoundIn(siteText, domain);
  const candidates: DiscoveryCandidate[] = emails.map((email, index) => {
    const pattern = generatedCandidates[index]?.pattern ?? "first";
    const publicMatch = publicEmails.has(email);
    const gravatarFound = gravatarSignals[index] ?? false;
    const signals = [
      `Generated pattern: ${pattern}`,
      mxValid ? "Domain has MX records" : "No MX records found",
      ...(mxValid && provider !== "Unknown" ? [`Mail provider: ${provider}`] : []),
      ...(publicMatch ? ["Public company page lists this address"] : []),
      ...(gravatarFound ? ["Gravatar avatar found (weak profile signal)"] : []),
    ];
    const patternPrior: Record<string, number> = { first: 18, "first.last": 15, "f.last": 13, firstlast: 11 };
    const confidence = Math.min(100,
      patternPrior[pattern] + (mxValid ? 25 : 0) + (publicMatch ? 35 : 0) + (gravatarFound ? 22 : 0),
    );

    return { email, pattern, confidence: mxValid ? confidence : Math.min(confidence, 45), mxValid, provider, signals };
  }).sort((left, right) => right.confidence - left.confidence);

  return NextResponse.json({
    domain,
    ...(company ? { company } : {}),
    ...(role ? { role } : {}),
    mxValid,
    provider,
    candidates,
    notice: "Confidence reflects public signals only; it does not confirm mailbox delivery or consent to contact.",
  }, { headers: { "Cache-Control": "no-store" } });
}
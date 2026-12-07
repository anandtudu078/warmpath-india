import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { normalizeSettingsEmail, parseUserPreferences } from "@/lib/user-settings";
import { updateDefaultDraftSignature } from "@/lib/draft-signature";
import { prisma } from "@/lib/prisma";

function validEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view account settings." }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        email: true,
        outreachEmail: true,
        settings: true,
        googleSubject: true,
        accessTokenEncrypted: true,
        smtpEmail: true,
        smtpAppPasswordEncrypted: true,
        tokenExpiresAt: true,
      },
    });
    if (!user) return NextResponse.json({ error: "This account is no longer available." }, { status: 404 });

    return NextResponse.json({
      account: {
        name: user.name ?? session.user.name ?? "",
        email: user.outreachEmail ?? user.email,
        schoolName: parseUserPreferences(user.settings).schoolName,
        preferences: parseUserPreferences(user.settings),
      },
      security: {
        loginEmail: user.email,
        googleSignIn: Boolean(user.googleSubject),
        googleTokenStored: Boolean(user.accessTokenEncrypted),
        tokenExpiresAt: user.tokenExpiresAt?.toISOString() ?? null,
        smtpConfigured: Boolean(user.smtpEmail && user.smtpAppPasswordEncrypted),
        smtpEmail: user.smtpEmail ?? null,
      },
    });
  } catch {
    return NextResponse.json({ error: "Settings are temporarily unavailable." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update account settings." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid settings." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Send valid settings." }, { status: 400 });
  }

  const record = payload as Record<string, unknown>;
  const hasName = Object.hasOwn(record, "name");
  const hasEmail = Object.hasOwn(record, "email");
  const hasSchool = Object.hasOwn(record, "schoolName");
  const rawName = hasName && typeof record.name === "string" ? record.name.trim() : null;
  const rawEmail = hasEmail && typeof record.email === "string" ? normalizeSettingsEmail(record.email) : null;
  const rawSchool = hasSchool && typeof record.schoolName === "string" ? record.schoolName.trim() : null;

  if ((hasName && (!rawName || rawName.length > 100)) ||
    (hasEmail && (!rawEmail || !validEmail(rawEmail))) ||
    (hasSchool && rawSchool === null) || (rawSchool?.length ?? 0) > 160) {
    return NextResponse.json({ error: "Enter a valid name, email address, and school name." }, { status: 400 });
  }

  const preferenceKeys = ["matchingEnabled", "weeklyHours", "weeklyCoffeeChatGoal", "calendarEnabled", "walkthroughCompleted"] as const;
  for (const key of preferenceKeys) {
    if (!Object.hasOwn(record, key)) continue;
    if (key === "matchingEnabled" || key === "calendarEnabled" || key === "walkthroughCompleted") {
      if (typeof record[key] !== "boolean") return NextResponse.json({ error: `Invalid ${key} setting.` }, { status: 400 });
    } else if (typeof record[key] !== "number" || !Number.isInteger(record[key])) {
      return NextResponse.json({ error: `Invalid ${key} setting.` }, { status: 400 });
    }
  }
  if (typeof record.weeklyHours === "number" && (record.weeklyHours < 0 || record.weeklyHours > 168) ||
    typeof record.weeklyCoffeeChatGoal === "number" && (record.weeklyCoffeeChatGoal < 0 || record.weeklyCoffeeChatGoal > 30)) {
    return NextResponse.json({ error: "Keep weekly hours between 0 and 168 and coffee chats between 0 and 30." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const current = await transaction.user.findUnique({
        where: { id: session.user.id },
        select: { name: true, email: true, outreachEmail: true, settings: true },
      });
      if (!current) return null;
      const preferences = parseUserPreferences(current.settings);
      const nextPreferences = parseUserPreferences({
        ...preferences,
        ...(hasSchool ? { schoolName: rawSchool } : {}),
        ...Object.fromEntries(preferenceKeys.filter((key) => Object.hasOwn(record, key)).map((key) => [key, record[key]])),
      });
      const user = await transaction.user.update({
        where: { id: session.user.id },
        data: {
          ...(hasName ? { name: rawName } : {}),
          ...(hasEmail ? { outreachEmail: rawEmail } : {}),
          settings: nextPreferences as unknown as Prisma.InputJsonValue,
        },
        select: { name: true, email: true, outreachEmail: true },
      });

      let updatedDrafts = 0;
      const nextName = user.name ?? session.user.name ?? "";
      const nextEmail = user.outreachEmail ?? user.email;
      if ((hasName || hasEmail) && (current.name !== nextName || (current.outreachEmail ?? current.email) !== nextEmail)) {
        const drafts = await transaction.emailDraft.findMany({
          where: { userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
          select: { id: true, body: true },
        });
        for (const draft of drafts) {
          const body = updateDefaultDraftSignature(draft.body, current.name ?? session.user.name ?? "", current.outreachEmail ?? current.email, nextName, nextEmail);
          if (body !== draft.body) {
            await transaction.emailDraft.updateMany({
              where: { id: draft.id, userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
              data: { body },
            });
            updatedDrafts += 1;
          }
        }
      }
      return { user, nextPreferences, updatedDrafts };
    });
    if (!result) return NextResponse.json({ error: "This account is no longer available." }, { status: 404 });
    return NextResponse.json({
      saved: true,
      updatedDrafts: result.updatedDrafts,
      account: { name: result.user.name ?? session.user.name ?? "", email: result.user.outreachEmail ?? result.user.email, schoolName: result.nextPreferences.schoolName, preferences: result.nextPreferences },
    });
  } catch {
    return NextResponse.json({ error: "Your settings could not be saved. Please try again." }, { status: 503 });
  }
}
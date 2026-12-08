import "server-only";
import { randomBytes } from "node:crypto";
import { google } from "googleapis";
import { createTransport } from "nodemailer";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { isFollowUpParentDispatchable } from "@/lib/follow-up-sequence";
import { isAllowedDispatchRecipient } from "@/lib/outreach-mode";
import { checkLiveSendCapacity, startOfUtcDay } from "@/lib/send-limits";
import { appendUnsubscribeFooter, isSuppressed } from "@/lib/suppression";
import { decryptToken, encryptToken } from "@/lib/token-encryption";
import { DraftDispatchError, normalizeProviderDispatchError } from "@/lib/draft-dispatch-error";

type DraftEdits = {
  recipientEmail: string;
  subject: string;
  body: string;
  attachResume: boolean;
};

type DispatchOptions = {
  draftId: string;
  userId?: string;
  edits?: DraftEdits;
  dueOnly?: boolean;
};

function wrapBase64(value: string) {
  return value.match(/.{1,76}/g)?.join("\r\n") ?? "";
}

function buildRawMessage(from: string, to: string, subject: string, body: string, resume?: Uint8Array, filename?: string) {
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`,
    "MIME-Version: 1.0",
  ];
  const encodedBody = wrapBase64(Buffer.from(body, "utf8").toString("base64"));

  if (!resume) {
    return Buffer.from([
      ...headers,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      encodedBody,
    ].join("\r\n")).toString("base64url");
  }

  const boundary = `WarmPath-${randomBytes(18).toString("hex")}`;
  const safeFilename = (filename || "Resume.pdf").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "Resume.pdf";
  const encodedResume = wrapBase64(Buffer.from(resume).toString("base64"));
  const message = [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encodedBody,
    `--${boundary}`,
    `Content-Type: application/pdf; name="${safeFilename}"`,
    `Content-Disposition: attachment; filename="${safeFilename}"`,
    "Content-Transfer-Encoding: base64",
    "",
    encodedResume,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  return Buffer.from(message).toString("base64url");
}

export async function gmailClient(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      accessTokenEncrypted: true,
      refreshTokenEncrypted: true,
      tokenExpiresAt: true,
    },
  });

  if (!user || (!user.accessTokenEncrypted && !user.refreshTokenEncrypted)) {
    throw new DraftDispatchError("Reconnect Google to send from your Gmail account.", 503);
  }

  const oauth2 = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  );
  const refreshToken = user.refreshTokenEncrypted ? decryptToken(user.refreshTokenEncrypted) : undefined;
  let accessToken = user.accessTokenEncrypted ? decryptToken(user.accessTokenEncrypted) : undefined;
  oauth2.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: user.tokenExpiresAt?.getTime(),
  });

  if (!accessToken || (refreshToken && (!user.tokenExpiresAt || user.tokenExpiresAt.getTime() <= Date.now() + 60_000))) {
    if (!refreshToken) {
      throw new DraftDispatchError("Reconnect Google to refresh your Gmail access.", 503);
    }

    const refreshed = await oauth2.refreshAccessToken();
    accessToken = refreshed.credentials.access_token ?? undefined;

    if (!accessToken) {
      throw new DraftDispatchError("Google did not return a refreshed access token.", 502);
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        accessTokenEncrypted: encryptToken(accessToken),
        ...(refreshed.credentials.refresh_token
          ? { refreshTokenEncrypted: encryptToken(refreshed.credentials.refresh_token) }
          : {}),
        tokenExpiresAt: refreshed.credentials.expiry_date
          ? new Date(refreshed.credentials.expiry_date)
          : null,
      },
    });
    oauth2.setCredentials(refreshed.credentials);
  }

  return { client: google.gmail({ version: "v1", auth: oauth2 }), senderEmail: user.email };
}

export async function dispatchDraft({ draftId, userId, edits, dueOnly = false }: DispatchOptions) {
  const now = new Date();
  const where: Prisma.EmailDraftWhereInput = {
    id: draftId,
    ...(userId ? { userId } : {}),
    status: dueOnly ? "SCHEDULED" : { in: ["PENDING_REVIEW", "SCHEDULED"] },
    ...(dueOnly ? { scheduledAt: { lte: now } } : {}),
  };
  const draftBeforeClaim = await prisma.emailDraft.findFirst({
    where,
    include: { parentDraft: { select: { status: true } } },
  });

  if (!draftBeforeClaim) {
    throw new DraftDispatchError("This draft is no longer ready to send.", 409);
  }

  if (draftBeforeClaim.sequenceStep > 1 && !isFollowUpParentDispatchable(draftBeforeClaim.parentDraft?.status ?? null)) {
    throw new DraftDispatchError("A follow-up can only be sent after its initial email has been sent.", 409);
  }

  const updateResult = await prisma.emailDraft.updateMany({
    where: {
      id: draftId,
      userId: draftBeforeClaim.userId,
      status: draftBeforeClaim.status,
      ...(dueOnly ? { scheduledAt: { lte: now } } : {}),
      ...(draftBeforeClaim.sequenceStep > 1 ? { parentDraft: { is: { status: "SENT" } } } : {}),
    },
    data: {
      status: "SENDING",
      ...(edits ? {
        recipientEmail: edits.recipientEmail,
        subject: edits.subject,
        body: edits.body,
        attachResume: edits.attachResume,
      } : {}),
    },
  });

  if (updateResult.count !== 1) {
    throw new DraftDispatchError("This draft is already being sent or has changed.", 409);
  }

  const draft = await prisma.emailDraft.findUnique({
    where: { id: draftId },
    include: {
      contact: { select: { email: true, mxValid: true } },
      user: {
        select: {
          id: true,
          email: true,
          smtpEmail: true,
          smtpAppPasswordEncrypted: true,
          profile: { select: { resumePdf: true, resumeFileName: true } },
        },
      },
    },
  });

  if (!draft) {
    throw new DraftDispatchError("The draft could not be loaded.", 404);
  }

  const recipientEmail = draft.recipientEmail || draft.contact.email;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || !draft.subject.trim() || !draft.body.trim()) {
    await prisma.emailDraft.updateMany({
      where: { id: draft.id, status: "SENDING" },
      data: { status: draftBeforeClaim.status },
    });
    throw new DraftDispatchError("Add a valid recipient, subject, and message before sending.", 400);
  }
  if (!isAllowedDispatchRecipient({
    recipientEmail,
    accountEmail: draft.user.email,
    contactEmail: draft.contact.email,
    contactMxValid: draft.contact.mxValid,
  })) {
    await prisma.emailDraft.updateMany({
      where: { id: draft.id, status: "SENDING" },
      data: { status: draftBeforeClaim.status },
    });
    throw new DraftDispatchError("The recipient must be your signed-in test address or this contact's MX-verified email.", 403);
  }

  const isTestRecipient = recipientEmail.trim().toLowerCase() === draft.user.email.trim().toLowerCase();

  if (await isSuppressed(draft.userId, recipientEmail)) {
    await prisma.emailDraft.updateMany({
      where: { id: draft.id, status: "SENDING" },
      data: { status: draftBeforeClaim.status },
    });
    throw new DraftDispatchError("This recipient has unsubscribed from your outreach. Remove them from your list instead.", 409);
  }

  if (!isTestRecipient) {
    const now = new Date();
    const [sentToday, lastSent] = await Promise.all([
      prisma.emailDraft.count({
        where: {
          userId: draft.userId,
          status: { in: ["SENT", "REPLIED", "MEETING_BOOKED"] },
          sentAt: { gte: startOfUtcDay(now) },
        },
      }),
      prisma.emailDraft.findFirst({
        where: {
          userId: draft.userId,
          status: { in: ["SENT", "REPLIED", "MEETING_BOOKED"] },
          sentAt: { not: null },
        },
        orderBy: { sentAt: "desc" },
        select: { sentAt: true },
      }),
    ]);
    const capacity = checkLiveSendCapacity({ sentToday, lastSentAt: lastSent?.sentAt ?? null, now });
    if (!capacity.allowed) {
      await prisma.emailDraft.updateMany({
        where: { id: draft.id, status: "SENDING" },
        data: { status: draftBeforeClaim.status },
      });
      throw new DraftDispatchError(capacity.reason, 429);
    }
  }

  const sendBody = isTestRecipient
    ? draft.body
    : appendUnsubscribeFooter({ body: draft.body, userId: draft.userId, email: recipientEmail });

  if (draft.attachResume && !draft.user.profile?.resumePdf) {
    await prisma.emailDraft.updateMany({
      where: { id: draft.id, status: "SENDING" },
      data: { status: draftBeforeClaim.status },
    });
    throw new DraftDispatchError("Upload a PDF resume before attaching it.", 400);
  }

  let threadId: string | null = null;

  try {
    const resume = draft.attachResume ? draft.user.profile?.resumePdf ?? undefined : undefined;
    const filename = draft.user.profile?.resumeFileName ?? undefined;

    if (draft.user.smtpEmail && draft.user.smtpAppPasswordEncrypted) {
      const transporter = createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          user: draft.user.smtpEmail,
          pass: decryptToken(draft.user.smtpAppPasswordEncrypted),
        },
      });

      try {
        await transporter.sendMail({
          from: draft.user.smtpEmail,
          to: recipientEmail,
          subject: draft.subject,
          text: sendBody,
          ...(resume ? {
            attachments: [{
              filename: filename || "Resume.pdf",
              content: Buffer.from(resume),
              contentType: "application/pdf",
            }],
          } : {}),
        });
      } finally {
        transporter.close();
      }
    } else {
      const gmail = await gmailClient(draft.userId);
      const raw = buildRawMessage(
        gmail.senderEmail,
        recipientEmail,
        draft.subject,
        sendBody,
        resume,
        filename,
      );
      const sentMessage = await gmail.client.users.messages.send({ userId: "me", requestBody: { raw } });
      threadId = sentMessage.data.threadId ?? null;
    }
  } catch (error) {
    try {
      await prisma.emailDraft.updateMany({
        where: { id: draft.id, status: "SENDING" },
        data: { status: draftBeforeClaim.status },
      });
    } catch {
      console.error("Could not restore draft status after a provider send failure.");
    }
    throw normalizeProviderDispatchError(error);
  }

  await prisma.emailDraft.update({
    where: { id: draft.id },
    data: {
      status: "SENT",
      sentAt: new Date(),
      gmailThreadId: threadId,
    },
  });

  return { threadId };
}
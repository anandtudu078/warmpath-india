import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { parseContactsCsv, type ContactInput } from "@/lib/contact-csv";
import { prisma } from "@/lib/prisma";

const MAX_CSV_BYTES = 2 * 1024 * 1024;

function parseStringList(value: unknown) {
  if (Array.isArray(value)) {
    return [...new Set(value.filter((item): item is string => typeof item === "string")
      .map((item) => item.trim().slice(0, 120))
      .filter(Boolean))].slice(0, 30);
  }

  return typeof value === "string"
    ? [...new Set(value.split(/[,;|]/).map((item) => item.trim().slice(0, 120)).filter(Boolean))].slice(0, 30)
    : [];
}

function parseContact(value: unknown): ContactInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const text = (field: string, maxLength: number) => typeof record[field] === "string"
    ? record[field].trim().slice(0, maxLength)
    : "";
  const contact: ContactInput = {
    name: text("name", 160),
    email: text("email", 254).toLowerCase(),
    role: text("role", 200),
    company: text("company", 200),
    location: text("location", 200),
    school: text("school", 200),
    interests: parseStringList(record.interests),
    tags: parseStringList(record.tags),
    skills: parseStringList(record.skills),
    industry: text("industry", 200) || null,
  };

  return contact.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email) ? contact : null;
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to add contacts." }, { status: 401 });
  }

  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    let formData: FormData;

    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "The CSV upload could not be read." }, { status: 400 });
    }

    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Choose a CSV file to import." }, { status: 400 });
    }

    if (file.size > MAX_CSV_BYTES) {
      return NextResponse.json({ error: "CSV files must be 2 MB or smaller." }, { status: 413 });
    }

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      return NextResponse.json({ error: "Upload a CSV file." }, { status: 415 });
    }

    let parsed: ReturnType<typeof parseContactsCsv>;

    try {
      parsed = parseContactsCsv(await file.text());
    } catch (error) {
      const message = error instanceof Error ? error.message : "The CSV file could not be parsed.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    if (parsed.contacts.length === 0) {
      return NextResponse.json({
        error: "No valid contacts were found. Check the name and email columns.",
        invalidRows: parsed.invalidRows,
      }, { status: 400 });
    }

    try {
      const result = await prisma.contact.createMany({
        data: parsed.contacts.map((contact) => ({ ...contact, ownerUserId: session.user.id })),
        skipDuplicates: true,
      });

      return NextResponse.json({
        created: result.count,
        duplicates: parsed.contacts.length - result.count,
        invalidRows: parsed.invalidRows,
      });
    } catch (error) {
      console.error("CSV contact import failed.", error);
      return NextResponse.json({ error: "The CSV contacts could not be saved because the database is temporarily unavailable." }, { status: 503 });
    }
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send contact details as JSON." }, { status: 400 });
  }

  const contact = parseContact(payload);

  if (!contact) {
    return NextResponse.json({ error: "Enter a name and a valid email address." }, { status: 400 });
  }

  try {
    const saved = await prisma.contact.create({
      data: { ...contact, ownerUserId: session.user.id },
      select: { id: true },
    });

    return NextResponse.json({ contactId: saved.id }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "A contact with this email address already exists." }, { status: 409 });
    }

    console.error("Contact creation failed.", error);
    return NextResponse.json({ error: "The contact could not be saved because the database is temporarily unavailable." }, { status: 503 });
  }
}
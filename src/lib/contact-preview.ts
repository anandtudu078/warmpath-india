export type ContactPreviewSource = {
  name: string;
  email: string;
  role: string;
  company: string;
  location: string;
  school: string;
  interests: string[];
  tags: string[];
};

export type ContactPreviewCard = Omit<ContactPreviewSource, "email" | "interests" | "tags"> & {
  initials: string;
  maskedEmail: string;
  signals: string[];
};

export function getContactMonogram(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function maskContactEmail(email: string) {
  const separator = email.lastIndexOf("@");
  const localPart = email.slice(0, separator);
  const domain = email.slice(separator + 1);

  if (separator <= 0 || !domain) {
    return "***";
  }

  return `${localPart[0]}***@${domain}`;
}

function toPreviewCard(contact: ContactPreviewSource): ContactPreviewCard {
  const signals = [...new Set([
    "Alumni",
    ...contact.tags.slice(0, 1),
    ...contact.interests.slice(0, 1),
  ])].slice(0, 3);

  return {
    name: contact.name,
    role: contact.role,
    company: contact.company,
    location: contact.location,
    school: contact.school,
    initials: getContactMonogram(contact.name),
    maskedEmail: maskContactEmail(contact.email),
    signals,
  };
}

export function buildContactPreviewRows(contacts: ContactPreviewSource[]) {
  const uniqueContacts = [...new Map(contacts.map((contact) => [contact.email.trim().toLowerCase(), contact])).values()]
    .filter((contact) => /\bindia\b/i.test(contact.location))
    .filter((contact) => !/investor|venture capital|private equity|investment banking|investment director/i.test([contact.role, contact.company, ...contact.tags].join(" ")));
  const usedEmails = new Set<string>();
  const take = (candidates: ContactPreviewSource[], limit: number) => {
    const selected: ContactPreviewSource[] = [];
    for (const contact of candidates) {
      const email = contact.email.trim().toLowerCase();
      if (usedEmails.has(email)) continue;
      usedEmails.add(email);
      selected.push(contact);
      if (selected.length === limit) break;
    }
    return selected;
  };

  const recruiters = uniqueContacts.filter((contact) => /recruit/i.test(contact.role));
  const founders = uniqueContacts.filter((contact) => /founder/i.test(contact.role));
  const technologyLeaders = uniqueContacts.filter((contact) => /chief technology officer|\bcto\b/i.test(contact.role));
  const directors = uniqueContacts.filter((contact) => /director/i.test(contact.role));

  const rowOneContacts = [...take(recruiters, 1), ...take(founders, 1), ...take(directors, 2)];
  const rowTwoContacts = [...take(technologyLeaders, 1), ...take(directors, 3)];

  return [rowOneContacts.map(toPreviewCard), rowTwoContacts.map(toPreviewCard)] as const;
}
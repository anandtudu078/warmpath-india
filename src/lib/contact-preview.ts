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
  const recruiters = contacts.filter((contact) => /recruit/i.test(contact.role));
  const founders = contacts.filter((contact) => /founder/i.test(contact.role));
  const technologyLeaders = contacts.filter((contact) => /chief technology officer|\bcto\b/i.test(contact.role));
  const directors = contacts.filter((contact) => /director/i.test(contact.role));

  const rowOneContacts = [recruiters[0], founders[0], ...directors.slice(0, 2)].filter(
    (contact): contact is ContactPreviewSource => Boolean(contact),
  );
  const rowTwoContacts = [technologyLeaders[0], ...directors.slice(2, 5)].filter(
    (contact): contact is ContactPreviewSource => Boolean(contact),
  );

  return [rowOneContacts.map(toPreviewCard), rowTwoContacts.map(toPreviewCard)] as const;
}
export type ReviewQueueContact = {
  id: string;
  email: string;
  role: string;
  company: string;
  location?: string;
  school?: string;
};

export type ReviewQueueGroup<T> = {
  key: string;
  drafts: T[];
};

export function isCleanReviewContact(contact: ReviewQueueContact) {
  const details = [contact.role, contact.company, contact.location ?? "", contact.school ?? ""];
  return !details.some((value) => /\bnot listed\b/i.test(value)) &&
    !/\bgithub contributor\b/i.test(contact.role);
}

export function groupReviewDrafts<T extends { id: string; contact: ReviewQueueContact }>(drafts: T[]): ReviewQueueGroup<T>[] {
  const groups: ReviewQueueGroup<T>[] = [];
  const groupByIdentity = new Map<string, ReviewQueueGroup<T>>();

  for (const draft of drafts) {
    if (!isCleanReviewContact(draft.contact)) continue;

    const contactId = draft.contact.id.trim();
    const email = draft.contact.email.trim().toLowerCase();
    const identities = [contactId ? `id:${contactId}` : "", email ? `email:${email}` : ""].filter(Boolean);
    const matches = [...new Set(identities.flatMap((identity) => {
      const group = groupByIdentity.get(identity);
      return group ? [group] : [];
    }))];
    const group = matches[0] ?? { key: identities[0] ?? `draft:${draft.id}`, drafts: [] };

    for (const duplicateGroup of matches.slice(1)) {
      group.drafts.push(...duplicateGroup.drafts);
      const index = groups.indexOf(duplicateGroup);
      if (index >= 0) groups.splice(index, 1);
      for (const [identity, candidate] of groupByIdentity) {
        if (candidate === duplicateGroup) groupByIdentity.set(identity, group);
      }
    }

    if (matches.length === 0) groups.push(group);
    group.drafts.push(draft);
    identities.forEach((identity) => groupByIdentity.set(identity, group));
  }

  return groups;
}
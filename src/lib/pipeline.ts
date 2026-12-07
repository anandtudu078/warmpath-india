export type PipelineContactIdentity = {
  id: string;
  email: string;
};

export function deduplicatePipelineDrafts<T extends { contact: PipelineContactIdentity }>(drafts: T[]): T[] {
  const seen = new Set<string>();

  return drafts.filter((draft) => {
    const contactId = draft.contact.id.trim();
    const email = draft.contact.email.trim().toLowerCase();
    const keys = [contactId ? `id:${contactId}` : "", email ? `email:${email}` : ""].filter(Boolean);
    const duplicate = keys.some((key) => seen.has(key));
    keys.forEach((key) => seen.add(key));
    return !duplicate;
  });
}
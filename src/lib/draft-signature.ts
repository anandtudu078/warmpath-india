export function updateDefaultDraftSignature(body: string, previousName: string, previousEmail: string, nextName: string, nextEmail: string) {
  const name = previousName.trim();
  if (!name) return body;

  const oldSuffixes = [
    `Best,\n${name}${previousEmail.trim() ? `\n${previousEmail.trim()}` : ""}`,
    `Best, ${name}${previousEmail.trim() ? `\n${previousEmail.trim()}` : ""}`,
  ];
  const newSuffix = `Best,\n${nextName.trim()}${nextEmail.trim() ? `\n${nextEmail.trim()}` : ""}`;
  const suffix = oldSuffixes.find((candidate) => body.endsWith(candidate));
  return suffix ? `${body.slice(0, -suffix.length)}${newSuffix}` : body;
}
/** Menu choices describe an asset in the prompt; they do not assign a frame. */
export function canvasMention(token: string, role: string): string {
  return role ? `@${token} ${role}\n` : `@${token} `;
}

export function appendCanvasMention(draft: string, mention: string): string {
  const existing = draft.trimEnd();
  if (!existing) return mention;
  return `${existing}${mention.endsWith("\n") ? "\n" : " "}${mention}`;
}

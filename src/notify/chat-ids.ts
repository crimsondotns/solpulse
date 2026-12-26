/** "-1001234567890_6" is topic 6 of a group. Without a topic it is the chat id alone. */
export function splitChat(text: string): { chatId: string; topicId: string } {
  const [, chatId, topicId] = /^(-?\d+)_(\d+)$/.exec(text.trim()) ?? [];
  return chatId ? { chatId, topicId } : { chatId: text.trim(), topicId: "" };
}

export const joinChat = (chatId: string, topicId: string) =>
  topicId ? `${chatId}_${topicId}` : chatId;

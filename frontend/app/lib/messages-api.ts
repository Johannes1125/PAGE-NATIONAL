import { api } from './api-client';

export type ConversationTag = 'admin' | 'organization' | 'users';

export type ConversationSummary = {
  conversationId: string;
  name: string;
  role: string;
  tag: ConversationTag;
  subject: string | null;
  lastMessage: string;
  timestamp: string | null;
  unread: boolean;
};

export type ChatMessage = {
  id: string;
  senderName: string;
  isMine: boolean;
  subject: string | null;
  text: string;
  status: string;
  createdAt: string | null;
  timestamp: string;
  attachments: { id: string; fileName: string; filePath: string }[];
};

export type ReplyDraft = { subject: string; text: string; attachment: File | null };

export const messagesApi = {
  list: () => api.get<{ threads: ConversationSummary[] }>('/messages'),
  history: (conversationId: string) =>
    api.get<{ messages: ChatMessage[] }>(`/messages/${encodeURIComponent(conversationId)}`),
  async reply(conversationId: string, draft: ReplyDraft) {
    const body = new FormData();
    body.set('conversation_id', conversationId);
    body.set('subject', draft.subject.trim());
    body.set('text', draft.text.trim());
    if (draft.attachment) body.set('attachment', draft.attachment);

    const result = await api.postMultipart<{ success: boolean; formatted: ChatMessage }>('/messages', body);
    if (!result?.success || !result.formatted) throw new Error('Unable to send the reply. Try again.');
    return result.formatted;
  },
};

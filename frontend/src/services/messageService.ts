// Chat de ayuda, buzón de sugerencias y avisos del panel.
import api from './api';
import type { ChatMessage, ChatState, ChatStatus, ChatThread, Feedback, FeedbackKind, FeedbackStatus, Pending } from '../types';

// ---------- Cliente ----------
type Base = { token?: string; locale: string; after: number; website: string };
export const sendChat = (p: Base & { message: string }) => api.post<ChatState>('/chat/messages', p).then((r) => r.data);
export const askHuman = (p: Base & { name?: string; contact?: string }) => api.post<ChatState>('/chat/human', p).then((r) => r.data);
export const syncChat = (token: string, after: number) => api.post<ChatState>('/chat/sync', { token, after }).then((r) => r.data);
export const sendFeedback = (p: { kind: FeedbackKind; message: string; name?: string; contact?: string; order_number?: string; locale: string; website: string }) =>
  api.post('/feedback', p).then((r) => r.data);

// ---------- Personal ----------
export const listChats = (params: { status?: 'open' | ChatStatus; limit?: number; offset?: number }) =>
  api.get<{ chats: ChatThread[]; total: number }>('/chat', { params }).then((r) => r.data);
export const openChat = (id: number, after = 0) => api.get<{ chat: ChatThread; messages: ChatMessage[] }>(`/chat/${id}`, { params: { after } }).then((r) => r.data);
export const replyChat = (id: number, message: string) => api.post<{ message: ChatMessage }>(`/chat/${id}/reply`, { message }).then((r) => r.data.message);
export const setChatStatus = (id: number, status: 'bot' | 'closed') => api.put<{ chat: ChatThread }>(`/chat/${id}/status`, { status }).then((r) => r.data.chat);

export const listFeedback = (params: { kind?: FeedbackKind; status?: FeedbackStatus }) => api.get<{ feedback: Feedback[]; total: number }>('/feedback', { params }).then((r) => r.data);
export const updateFeedback = (id: number, p: { status?: FeedbackStatus; staff_note?: string }) => api.put<{ feedback: Feedback }>(`/feedback/${id}`, p).then((r) => r.data.feedback);

export const pending = () => api.get<{ pending: Pending }>('/staff/pending').then((r) => r.data.pending);
export const pushKey = () => api.get<{ publicKey: string }>('/staff/push').then((r) => r.data.publicKey);
export const pushSubscribe = (s: PushSubscriptionJSON, label: string) =>
  api.post('/staff/push', { endpoint: s.endpoint, keys: { p256dh: s.keys?.p256dh, auth: s.keys?.auth }, label });
export const pushRemove = (endpoint: string) => api.post('/staff/push/remove', { endpoint });

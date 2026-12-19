import { isAxiosError } from 'axios'
import { apiClient } from './client'
import type { RequestOptions } from './contracts'

interface OlxConversationAttachmentView {
  index: number
  name: string
}

interface OlxConversationPartView {
  currency?: string | null
  id: string
  name: string
  price?: number | null
  quantityAvailable?: number | null
}

interface OlxConversationReadView {
  markedRead: boolean
}

interface OlxConversationReplyView {
  sent: boolean
}

export interface OlxConversation {
  advertId: string
  advertTitle?: string | null
  createdAt: string
  id: string
  interlocutorId: string
  interlocutorName?: string | null
  linkedPart?: OlxConversationPartView
  unreadCount: number
}

export interface OlxConversationPage {
  canReply: boolean
  hasMore: boolean
  items: OlxConversation[]
  page: number
}

export interface OlxConversationHistory {
  canReply: boolean
  messages: OlxConversationMessage[]
}

export interface OlxConversationMessage {
  attachments?: OlxConversationAttachmentView[] | null
  createdAt: string
  direction: string
  id: string
  text: string
}

const threadsPath = '/integrations/olx/live/threads'
const requestTimeout = 45_000

function messagesPath(threadId: string) {
  return `${threadsPath}/${encodeURIComponent(threadId)}/messages`
}

export const olxMessagesApi = {
  async threads(
    page: number,
    expectedAccountId: string,
    options: RequestOptions = {},
  ): Promise<OlxConversationPage> {
    return (
      await apiClient.get<OlxConversationPage>(threadsPath, {
        timeout: requestTimeout,
        ...options,
        params: { page, expectedAccountId },
      })
    ).data
  },
  async history(
    threadId: string,
    expectedAccountId: string,
    options: RequestOptions = {},
  ): Promise<OlxConversationHistory> {
    return (
      await apiClient.get<OlxConversationHistory>(messagesPath(threadId), {
        timeout: requestTimeout,
        ...options,
        params: { expectedAccountId },
      })
    ).data
  },
  async reply(
    threadId: string,
    expectedAccountId: string,
    text: string,
    options: RequestOptions = {},
  ): Promise<OlxConversationReplyView> {
    return (
      await apiClient.post<OlxConversationReplyView>(
        messagesPath(threadId),
        { expectedAccountId, text },
        { timeout: requestTimeout, ...options },
      )
    ).data
  },
  async markRead(
    threadId: string,
    expectedAccountId: string,
    options: RequestOptions = {},
  ): Promise<OlxConversationReadView> {
    return (
      await apiClient.post<OlxConversationReadView>(
        `${threadsPath}/${encodeURIComponent(threadId)}/read`,
        { expectedAccountId },
        { timeout: requestTimeout, ...options },
      )
    ).data
  },
  async attachment(
    threadId: string,
    messageId: string,
    attachmentIndex: number,
    expectedAccountId: string,
    options: RequestOptions = {},
  ): Promise<Blob> {
    try {
      return (
        await apiClient.get<Blob>(
          `${messagesPath(threadId)}/${encodeURIComponent(messageId)}/attachments/${attachmentIndex}`,
          {
            timeout: requestTimeout,
            ...options,
            params: { expectedAccountId },
            responseType: 'blob',
          },
        )
      ).data
    } catch (error) {
      // The error envelope is a Blob when Axios is set to download the file.
      if (isAxiosError<unknown>(error) && error.response) {
        const body = error.response.data
        if (
          body instanceof Blob &&
          body.size <= 32 * 1024 &&
          /^(application\/json|application\/problem\+json)(?:;|$)/i.test(
            body.type,
          )
        ) {
          try {
            const decoded: unknown = JSON.parse(await body.text())
            error.response.data = decoded
          } catch {
            // Keep the original HTTP status for an unreadable error envelope.
          }
        }
      }
      throw error
    }
  },
}

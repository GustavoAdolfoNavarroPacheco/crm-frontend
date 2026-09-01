import React from 'react';
import { MessageSquare } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { useChatBot } from '../hooks/useChatBot';
import { ChatSidebar } from '../components/ChatSidebar';
import { ChatWindow } from '../components/ChatWindow';
import { ChatPlaceholder } from '../components/ChatPlaceholder';

export default function ChatBotPage() {
  const chatbot = useChatBot();

  return (
    <div className="flex h-[calc(100vh-130px)] md:h-[calc(100vh-100px)] lg:h-full flex-col gap-3">
      <PageHeader icon={MessageSquare} title="ChatBot" />

      <div className="flex flex-1 min-h-0 border border-border bg-card rounded-xl overflow-hidden shadow-sm">
        {/* 1. SIDEBAR: Chat list, search, and configuration */}
        <ChatSidebar chatbot={chatbot} />

        {/* 2. CHAT WINDOW: Message History or Placeholder screen */}
        {chatbot.selectedChat ? (
          <ChatWindow chatbot={chatbot} />
        ) : (
          <ChatPlaceholder chatbot={chatbot} />
        )}
      </div>
    </div>
  );
}

import axios from 'axios';
import { useRef, useState } from 'react';
import ChatInput, { type ChatFormData } from './ChatInput';
import ChatMessages from './ChatMessages';
import TypingIndicator from './Typingindicator';

export type Message = {
  content: string;
  role: 'user' | 'bot';
};

type ChatResponse = {
  message: string;
};

const ChatBot = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isBotTyping, setIsBotTyping] = useState(false);
  const [error, setError] = useState('');
  const conversationId = useRef(crypto.randomUUID());

  const onSubmit = async ({ prompt }: ChatFormData) => {
    try {
      setMessages((prev) => [...prev, { content: prompt, role: 'user' }]);
      setIsBotTyping(true);
      setError('');

      const { data } = await axios.post<ChatResponse>('/api/chat', {
        prompt,
        conversationId: conversationId.current,
      });

      setMessages((prev) => [
        ...prev,
        { content: data.message, role: 'bot' },
      ]);
    } catch (err) {
      console.error(err);
      setError('Something went wrong, try again!');
    } finally {
      setIsBotTyping(false);
    }
  };
return (
  <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-black">
    <div className="w-full max-w-3xl h-[85vh] bg-white dark:bg-gray-900 rounded-3xl p-4 shadow-lg flex flex-col">
      
      {/* Top bar */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          {/* הריבוע עם L */}
          <div className="h-12 w-12 flex items-center justify-center rounded-lg bg-gradient-to-br from-pink-600 to-purple-800 text-white font-bold text-lg shadow-md">
            LD 
          </div>

          {/* שם הצ׳אט וסטטוס */}
          <div>
            <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              ChatGPT
            </div>
            <div className="text-xs text-gray-400 dark:text-gray-400">
              Online · Ready to help
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-3 mb-3">
        <ChatMessages messages={messages} />
        {isBotTyping && <TypingIndicator />}
        {error && <p className="text-red-500">{error}</p>}
      </div>

      {/* Input */}
      <ChatInput onSubmit={onSubmit} />
    </div>
  </div>
);

};
export default ChatBot;

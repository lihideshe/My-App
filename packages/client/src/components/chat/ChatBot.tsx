import axios from 'axios';
import { useRef, useState } from 'react';
import TypingIndicator from './Typingindicator';
import type { Message } from './ChatMessages';
import ChatMessages from './ChatMessages';
import ChatInput, { type ChatFormData } from './ChatInput';
import popSound from '@/assets/sounds/pop.mp3'; 
import notificationSound from '@/assets/sounds/notification.mp3'; 

const popAudio = new Audio(popSound); 
popAudio.volume = 0.2; 

const notificationAudio = new Audio(notificationSound); 
notificationAudio.volume = 0.2; 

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
         popAudio.play(); 

         const { data } = await axios.post<ChatResponse>('/api/chat', {
            prompt,
            conversationId: conversationId.current,
         });
         setMessages((prev) => [
            ...prev,
            { content: data.message, role: 'bot' },
         ]); 
      notificationAudio.play(); 
      } catch (error) {
         console.error(error);
         setError('Something went wrong, try again!');
      } finally {
         setIsBotTyping(false);
      }
   };

  return (
  <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-black">
    <div className="w-full max-w-3xl h-[85vh] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-4 shadow-lg flex flex-col">
      
      {/* Top bar */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-pink-700 to-pink-900 flex items-center justify-center text-white font-semibold shadow-md">
            LD
          </div>

          <div>
            <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              ChatGPT 
            </div>
            <div className="text-xs text-gray-400">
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

      {/* Input – כאן תיבת הצ׳אט */}
      <ChatInput onSubmit={onSubmit} />
    </div>
  </div>
);

};

export default ChatBot;



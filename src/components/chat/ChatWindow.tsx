import React, { useState, useEffect } from 'react';
import { MessageCircle, Send, Smile, Paperclip, Phone, Video, Info } from 'lucide-react';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import { messagesAPI } from '../../lib/api';
import { socket } from '../../lib/socket';
import ConversationList from './ConversationList';
import MessageList from './MessageList';
import { toast } from 'react-hot-toast';

const ChatWindow: React.FC = () => {
  const { user } = useAuthStore();
  const { 
    conversations, 
    activeConversation, 
    messages, 
    setMessages, 
    addMessage, 
    updateConversationLastMessage 
  } = useChatStore();
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const activeConversationData = conversations.find(
    conv => conv.conversationId === activeConversation
  );

  useEffect(() => {
    if (activeConversation) {
      loadMessages();
      socket.emit('join_conversation', activeConversation);
    }
  }, [activeConversation]);

  const loadMessages = async () => {
    if (!activeConversation) return;
    
    setLoading(true);
    try {
      const friendId = activeConversationData?.friend._id;
      if (friendId) {
        const response = await messagesAPI.getConversationMessages(friendId);
        setMessages(response.data);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
      toast.error('Failed to load transmissions');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newMessage.trim() || !activeConversation || !activeConversationData) return;

    const messageContent = newMessage.trim();
    setNewMessage('');

    try {
      const response = await messagesAPI.sendMessage(
        activeConversationData.friend._id,
        messageContent
      );
      
      const message = response.data;
      addMessage(message);
      updateConversationLastMessage(activeConversation, message);
      
      // Emit message to other user
      socket.emit('send_message', {
        ...message,
        conversationId: activeConversation
      });
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send transmission');
      setNewMessage(messageContent); // Restore message on error
    }
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    
    // Emit typing indicator
    if (!isTyping && activeConversation) {
      setIsTyping(true);
      socket.emit('typing', {
        conversationId: activeConversation,
        isTyping: true
      });
    }
    
    // Clear typing indicator after 1 second of no typing
    setTimeout(() => {
      if (isTyping) {
        setIsTyping(false);
        socket.emit('typing', {
          conversationId: activeConversation,
          isTyping: false
        });
      }
    }, 1000);
  };

  const formatLastSeen = (lastSeen: string, isOnline: boolean) => {
    if (isOnline) return 'Online';
    
    const date = new Date(lastSeen);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    if (diffInMinutes < 10080) return `${Math.floor(diffInMinutes / 1440)}d ago`;
    return 'Long ago';
  };

  if (!activeConversation) {
    return (
      <div className="flex h-full">
        <ConversationList />
        <div className="flex-1 flex flex-col items-center justify-center bg-gray-900 border-l border-red-900">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-900 rounded-full flex items-center justify-center mx-auto mb-4 sith-glow">
              <MessageCircle className="w-8 h-8 text-red-400" />
            </div>
            <h2 className="text-xl font-semibold text-red-400 mb-2 sith-text-glow">
              Select a transmission
            </h2>
            <p className="text-gray-500">
              Choose an ally to begin communication
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      <ConversationList />
      <div className="flex-1 flex flex-col border-l border-red-900">
        {/* Chat Header */}
        <div className="bg-gray-800 border-b border-red-900 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="relative">
                {activeConversationData.friend.avatar ? (
                  <img 
                    src={activeConversationData.friend.avatar} 
                    alt={activeConversationData.friend.username}
                    className="w-10 h-10 rounded-full object-cover border-2 border-red-600 sith-glow"
                  />
                ) : (
                  <div className="w-10 h-10 bg-gradient-to-br from-red-600 to-red-800 rounded-full flex items-center justify-center sith-glow">
                    <span className="text-red-300 font-semibold">
                      {activeConversationData.friend.username.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-gray-800 ${
                  activeConversationData.friend.isOnline ? 'status-online' : 'status-offline'
                }`}></div>
              </div>
              <div>
                <h2 className="font-semibold text-red-400 sith-text-glow">
                  {activeConversationData.friend.username}
                </h2>
                <p className="text-sm text-gray-500">
                  {formatLastSeen(activeConversationData.friend.lastSeen, activeConversationData.friend.isOnline)}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button className="p-2 text-red-600 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors">
                <Phone className="w-5 h-5" />
              </button>
              <button className="p-2 text-red-600 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors">
                <Video className="w-5 h-5" />
              </button>
              <button className="p-2 text-red-600 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors">
                <Info className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-auto bg-gray-900">
          <MessageList messages={messages} currentUserId={user?._id} loading={loading} />
        </div>

        {/* Message Input */}
        <div className="bg-gray-800 border-t border-red-900 p-4">
          <form onSubmit={handleSendMessage} className="flex items-center space-x-3">
            <button
              type="button"
              className="p-2 text-red-600 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Paperclip className="w-5 h-5" />
            </button>
            <div className="flex-1 relative">
              <input
                type="text"
                value={newMessage}
                onChange={handleTyping}
                placeholder="Send a transmission..."
                className="w-full px-4 py-2 pr-12 border border-red-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 bg-gray-700 text-red-300 placeholder-gray-500"
                maxLength={1000}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-red-600 hover:text-red-400 transition-colors"
              >
                <Smile className="w-5 h-5" />
              </button>
            </div>
            <button
              type="submit"
              disabled={!newMessage.trim()}
              className="lightsaber-btn p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors sith-glow"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
// Chat.jsx

import React, { useState, useEffect, useRef } from 'react';
import Chatbot from 'react-chatbot-kit';
import 'react-chatbot-kit/build/main.css';
import './mbbot.css';

import MarkdownMessage from './MarkdownMessage';
import chatConfig from './chatConfig';

// =====================================================
// SessionId
// =====================================================

function getTurno() {
  const hora = new Date().getHours();

  if (hora >= 5 && hora < 12) return 'manha';
  if (hora >= 12 && hora < 18) return 'tarde';

  return 'noite';
}

function generateSessionId() {
  const agora = new Date();

  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  const hora = String(agora.getHours()).padStart(2, '0');
  const minuto = String(agora.getMinutes()).padStart(2, '0');
  const segundo = String(agora.getSeconds()).padStart(2, '0');

  const data = `${ano}${mes}${dia}`;
  const horario = `${hora}${minuto}${segundo}`;
  const turno = getTurno();

  const browser = (() => {
    const ua = navigator.userAgent.toLowerCase();

    if (ua.includes('chrome') && !ua.includes('edge')) return 'chrome';
    if (ua.includes('firefox')) return 'firefox';
    if (ua.includes('safari') && !ua.includes('chrome')) return 'safari';
    if (ua.includes('edge')) return 'edge';
    if (ua.includes('opera') || ua.includes('opr')) return 'opera';

    return 'outro';
  })();

  const randomId = Math.random().toString(36).substring(2, 8);

  return `${data}_${horario}_${turno}_${browser}_${randomId}`;
}

// =====================================================
// Configuração do react-chatbot-kit
// =====================================================

const config = {
  botName: chatConfig.bot.name,

  initialMessages: [
    {
      type: 'bot',
      id: '1',
      message: chatConfig.bot.initialMessage,
    },
  ],

  customStyles: {
    botMessageBox: {
      backgroundColor: chatConfig.colors.botMessageBox,
    },
    chatButton: {
      backgroundColor: chatConfig.colors.chatButton,
    },
  },

  customComponents: {
    botAvatar: () => (
      <img
        src={`${import.meta.env.BASE_URL}${chatConfig.images.botAvatar}`}
        alt={chatConfig.bot.name}
        style={{
          width: 50,
          height: 50,
          borderRadius: '50%',
          backgroundColor: '#fff',
          border: `2px solid ${chatConfig.colors.botAvatarBorder}`,
          padding: 3,
        }}
      />
    ),

    userAvatar: () => (
      <img
        src={`${import.meta.env.BASE_URL}${chatConfig.images.userAvatar}`}
        alt="Usuário"
        style={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          backgroundColor: '#fff',
          border: `2px solid ${chatConfig.colors.userAvatarBorder}`,
          padding: 3,
        }}
      />
    ),

    botChatMessage: (props) => <MarkdownMessage {...props} />,
  },
};

// =====================================================
// MessageParser
// =====================================================

const MessageParser = ({ children, actions }) => {
  const parse = (message) => {
    actions.handleUserMessage(message);
  };

  return React.Children.map(children, (child) =>
    React.cloneElement(child, { parse })
  );
};

// =====================================================
// ActionProvider
// =====================================================

const ActionProvider = ({
  createChatBotMessage,
  setState,
  children,
  runtimeRef,
}) => {
  const handleUserMessage = async (message) => {
    const { setLoading, sessionId } = runtimeRef.current;
    setLoading(true);

    try {
      const response = await fetch(chatConfig.backend.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-requested-with': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          sessionId,
          user_message: message,
        }),
      });

      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }

      const data = await response.json();
      console.log('Resposta do Webhook:', data);

      const botReply =
        data?.[0]?.output ||
        data?.output ||
        'Não consegui entender sua solicitação.';

      const botMessage = createChatBotMessage(botReply);

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, botMessage],
      }));
    } catch (error) {
      console.error('Erro ao conectar com o Webhook:', error);

      const botMessage = createChatBotMessage(
        'Erro ao conectar com o agente de IA 😢'
      );

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, botMessage],
      }));
    } finally {
      setLoading(false);
    }
  };

  return React.Children.map(children, (child) =>
    React.Children.isValidElement(child)
      ? React.cloneElement(child, {
          actions: {
            handleUserMessage,
          },
        })
      : child
  );
};

// =====================================================
// Componente principal
// =====================================================

export default function Chat() {
  const [sessionId] = useState(() => generateSessionId());
  const [isLoading, setIsLoading] = useState(false);
  // 'checking' | 'online' | 'offline'
  const [healthStatus, setHealthStatus] = useState('checking');

  const runtimeRef = useRef({ setLoading: setIsLoading, sessionId });
  runtimeRef.current = { setLoading: setIsLoading, sessionId };

  console.log('Session ID da conversa:', sessionId);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    async function checkHealth() {
      try {
        const res = await fetch(chatConfig.backend.healthUrl, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            'x-requested-with': 'XMLHttpRequest',
          },
        });

        if (!res.ok) {
          setHealthStatus('offline');
          return;
        }

        await res.json().catch(() => null);
        setHealthStatus('online');
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Falha no healthcheck:', error);
        }
        setHealthStatus('offline');
      } finally {
        clearTimeout(timeoutId);
      }
    }

    checkHealth();

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  const renderActionProvider = (props) => (
    <ActionProvider {...props} runtimeRef={runtimeRef} />
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        width: '100%',
        minHeight: '100vh',
        margin: 0,
        paddingTop: '1px',
        boxSizing: 'border-box',
      }}
    >
      {/* Banner */}
      <img
        src={`${import.meta.env.BASE_URL}${chatConfig.images.banner}`}
        alt={chatConfig.bot.name}
        className="movieback-banner"
      />

      {/* Status do agente */}
      <div
        style={{
          marginBottom: '8px',
          fontSize: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor:
              healthStatus === 'online'
                ? '#22c55e'
                : healthStatus === 'offline'
                ? '#ef4444'
                : '#eab308',
            display: 'inline-block',
          }}
        />
        <span>
          {healthStatus === 'online' && chatConfig.interface.healthOnlineText}
          {healthStatus === 'offline' && chatConfig.interface.healthOfflineText}
          {healthStatus === 'checking' && chatConfig.interface.healthCheckingText}
        </span>
      </div>

      {/* Chat */}
      <div className="chat-wrapper">
        <Chatbot
          config={config}
          messageParser={MessageParser}
          actionProvider={renderActionProvider}
          headerText={chatConfig.interface.headerText}
          placeholderText={chatConfig.interface.placeholderText}
        />

        {/* Loading */}
        {isLoading && (
          <div className="movieback-loading">
            <span className="movieback-loading-text">
              {chatConfig.interface.loadingText}
            </span>

            <span className="loading-dots">
              <span></span>
              <span></span>
              <span></span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

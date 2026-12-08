//Chat.jsx

import React, { useState, useEffect, useRef } from 'react';
import Chatbot from 'react-chatbot-kit';
import 'react-chatbot-kit/build/main.css';
import './mbbot.css';

import MarkdownMessage from './MarkdownMessage';
import chatConfig from './chatConfig';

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

  const ua = navigator.userAgent.toLowerCase();
  let browser = 'outro';
  if (ua.includes('chrome') && !ua.includes('edge')) browser = 'chrome';
  else if (ua.includes('firefox')) browser = 'firefox';
  else if (ua.includes('safari') && !ua.includes('chrome')) browser = 'safari';
  else if (ua.includes('edge')) browser = 'edge';
  else if (ua.includes('opera') || ua.includes('opr')) browser = 'opera';

  const randomId = Math.random().toString(36).substring(2, 8);
  return `${data}_${horario}_${turno}_${browser}_${randomId}`;
}

const baseUrl = import.meta.env.BASE_URL || '/';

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
        src={`${baseUrl}${chatConfig.images.botAvatar}`}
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
        src={`${baseUrl}${chatConfig.images.userAvatar}`}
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

const MessageParser = ({ children, actions }) => {
  const parse = (message) => {
    if (actions?.handleUserMessage) {
      actions.handleUserMessage(message);
    }
  };

  return React.Children.map(children, (child) =>
    React.isValidElement(child) ? React.cloneElement(child, { parse }) : child
  );
};

let currentRuntime = {
  setLoading: () => {},
  sessionId: '',
};

const ActionProvider = ({ createChatBotMessage, setState, children }) => {
  const handleUserMessage = async (message) => {
    const { setLoading, sessionId } = currentRuntime;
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
    React.isValidElement(child)
      ? React.cloneElement(child, { actions: { handleUserMessage } })
      : child
  );
};

export default function Chat() {
  const [sessionId] = useState(() => generateSessionId());
  const [isLoading, setIsLoading] = useState(false);
  const [healthStatus, setHealthStatus] = useState('checking');
  const didCheckRef = useRef(false);

  currentRuntime = { setLoading: setIsLoading, sessionId };

  useEffect(() => {
    if (didCheckRef.current) return;
    didCheckRef.current = true;

    if (!chatConfig.backend?.healthUrl) {
      setHealthStatus('offline');
      return;
    }

    fetch(chatConfig.backend.healthUrl, {
      method: 'GET',
      headers: {
        'x-requested-with': 'XMLHttpRequest',
      },
    })
      .then((res) => {
        setHealthStatus(res.ok ? 'online' : 'offline');
      })
      .catch((err) => {
        console.error('Falha no healthcheck:', err);
        setHealthStatus('offline');
      });
  }, []);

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
      <img
        src={`${baseUrl}${chatConfig.images.banner}`}
        alt={chatConfig.bot.name}
        className="movieback-banner"
      />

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
          {healthStatus === 'online' &&
            (chatConfig.interface.healthOnlineText || 'Agente online')}
          {healthStatus === 'offline' &&
            (chatConfig.interface.healthOfflineText || 'Agente offline')}
          {healthStatus === 'checking' &&
            (chatConfig.interface.healthCheckingText || 'Verificando...')}
        </span>
      </div>

      <div className="chat-wrapper">
        <Chatbot
          config={config}
          messageParser={MessageParser}
          actionProvider={ActionProvider}
          headerText={chatConfig.interface.headerText}
          placeholderText={chatConfig.interface.placeholderText}
        />

        {isLoading && (
          <div className="movieback-loading">
            <span className="movieback-loading-text">
              {chatConfig.interface.loadingText || 'Carregando...'}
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

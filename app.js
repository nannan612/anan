const chatArea = document.getElementById('chat-area');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const modelSelect = document.getElementById('model');
const endpointInput = document.getElementById('endpoint');
const saveEndpoint = document.getElementById('save-endpoint');
const clearChat = document.getElementById('clear-chat');
const messageTemplate = document.getElementById('message-template');

const state = {
  messages: [],
  endpoint: localStorage.getItem('ollama-endpoint') || endpointInput.value,
};

endpointInput.value = state.endpoint;

saveEndpoint.addEventListener('click', () => {
  state.endpoint = endpointInput.value.trim();
  localStorage.setItem('ollama-endpoint', state.endpoint);
  saveEndpoint.textContent = '已保存';
  setTimeout(() => (saveEndpoint.textContent = '保存'), 1500);
});

clearChat.addEventListener('click', () => {
  state.messages = [];
  chatArea.innerHTML = '';
});

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const content = chatInput.value.trim();
  if (!content) return;
  pushMessage('user', content);
  chatInput.value = '';
  sendToOllama(content);
});

function pushMessage(role, content) {
  const clone = messageTemplate.content.cloneNode(true);
  const article = clone.querySelector('.message');
  article.classList.add(role);
  clone.querySelector('header').textContent = role === 'user' ? '我' : '心语助手';
  clone.querySelector('p').textContent = content;
  chatArea.appendChild(clone);
  chatArea.scrollTop = chatArea.scrollHeight;
  state.messages.push({ role, content });
}

async function sendToOllama(content) {
  const placeholder = createPendingMessage();
  const controller = new AbortController();
  try {
    const response = await fetch(`${state.endpoint}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelSelect.value,
        messages: state.messages,
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      throw new Error('无法连接到 Ollama，确认服务已启动并允许跨域访问');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let assistantText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n');
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        if (!part.trim()) continue;
        const json = JSON.parse(part);
        if (json.message?.content) {
          assistantText += json.message.content;
          placeholder.querySelector('p').textContent = assistantText;
          chatArea.scrollTop = chatArea.scrollHeight;
        }
        if (json.done) break;
      }
    }

    state.messages.push({ role: 'assistant', content: assistantText });
    placeholder.querySelector('header').textContent = '心语助手';
  } catch (error) {
    placeholder.querySelector('p').textContent = `连接失败：${error.message}`;
    placeholder.classList.add('error');
  }
}

function createPendingMessage() {
  const clone = messageTemplate.content.cloneNode(true);
  const article = clone.querySelector('.message');
  article.classList.add('assistant');
  clone.querySelector('header').textContent = '心语助手正在回复...';
  clone.querySelector('p').textContent = '……';
  chatArea.appendChild(clone);
  chatArea.scrollTop = chatArea.scrollHeight;
  return article;
}

// 初始欢迎语
pushMessage(
  'assistant',
  '你好呀，我是你的心语伙伴。和我聊聊你的灵感、创意或心情吧～'
);

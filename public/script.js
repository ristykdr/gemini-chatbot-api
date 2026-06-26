const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');

// Inject CSS styles for markdown elements inside the chat bubble to keep it clean and neat
const style = document.createElement('style');
style.textContent = `
  .message {
    line-height: 1.6;
    word-break: break-word;
  }
  .message p {
    margin: 0 0 10px 0;
  }
  .message p:last-child {
    margin-bottom: 0;
  }
  .message h1, .message h2, .message h3, .message h4 {
    margin: 14px 0 8px 0;
    font-size: 1.15rem;
    font-weight: 700;
  }
  .message h1:first-child, .message h2:first-child, .message h3:first-child {
    margin-top: 0;
  }
  .message ul, .message ol {
    margin: 0 0 10px 0;
    padding-left: 20px;
  }
  .message li {
    margin-bottom: 6px;
  }
  .message hr {
    border: 0;
    border-top: 1px solid rgba(0, 0, 0, 0.1);
    margin: 12px 0;
  }
  .message strong {
    font-weight: 700;
  }
  .message.error {
    background-color: #f8d7da;
    color: #842029;
    border: 1px solid #f5c2c7;
  }
`;
document.head.appendChild(style);

// Dynamically load marked.js library from CDN for robust markdown parsing
const MARKED_CDN = 'https://cdn.jsdelivr.net/npm/marked/marked.min.js';
const markedPromise = new Promise((resolve) => {
  const script = document.createElement('script');
  script.src = MARKED_CDN;
  script.onload = () => resolve(window.marked);
  script.onerror = () => {
    console.warn('Failed to load marked.js from CDN. Using fallback parser.');
    resolve(null);
  };
  document.head.appendChild(script);
});

// A simple fallback markdown parser in case the CDN fails to load
function renderMarkdownFallback(text) {
  // Escape HTML to prevent XSS
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Bold texts (**text** or __text__)
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Headings
  html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr>');

  // Lists (simple conversion)
  html = html.replace(/^\s*[-*]\s+(.*?)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*?<\/li>)/gs, '<ul>$1</ul>');
  html = html.replace(/<\/ul>\s*<ul>/g, '');

  // Paragraphs / Newlines
  html = html.replace(/\n/g, '<br>');

  return html;
}

// Function to format and display message text
async function formatMessageText(element, text) {
  const marked = await markedPromise;
  if (marked) {
    // marked.parse returns HTML string
    element.innerHTML = marked.parse(text);
  } else {
    element.innerHTML = renderMarkdownFallback(text);
  }
}

// Array to store the conversation history matching the backend expectation
let conversation = [];

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // 1. Add user's message to the chat box UI
  appendMessage('user', userMessage);
  input.value = '';

  // 2. Add user's message to the local conversation state
  conversation.push({ role: 'user', text: userMessage });

  // 3. Show temporary "Thinking..." bot message
  const thinkingMessageElement = appendMessage('bot', 'Thinking...');

  // Disable input and button while waiting for the response to prevent double submission
  const submitButton = form.querySelector('button[type="submit"]');
  input.disabled = true;
  if (submitButton) submitButton.disabled = true;

  try {
    // 4. Send the conversation history as a POST request to /api/chat
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ conversation })
    });

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const data = await response.json();

    // 5. Replace "Thinking..." with the AI reply and add to history
    if (data && data.result) {
      const aiReply = data.result;

      // Render markdown correctly instead of plain text
      await formatMessageText(thinkingMessageElement, aiReply);

      conversation.push({ role: 'model', text: aiReply });
    } else {
      throw new Error('Invalid response structure or no result received.');
    }
  } catch (error) {
    console.error('Error during chatbot interaction:', error);

    // Replace the temporary message with the error notification
    thinkingMessageElement.textContent = 'Failed to get response from server.';
    thinkingMessageElement.classList.add('error');

    // Remove the last user message from history to maintain alternating roles for subsequent tries
    conversation.pop();
  } finally {
    // Re-enable elements
    input.disabled = false;
    if (submitButton) submitButton.disabled = false;
    input.focus();

    // Ensure the chat box scrolls to the bottom
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});

// Helper function to append a message to the chat box and return its element reference
function appendMessage(sender, text) {
  const msg = document.createElement('div');
  msg.classList.add('message', sender);
  msg.textContent = text; // Plain text initially
  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;
  return msg;
}

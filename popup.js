// WTFtnc Popup Script

const apiKeyInput = document.getElementById('apiKey');
const saveBtn = document.getElementById('saveBtn');
const clearBtn = document.getElementById('clearBtn');
const statusMessage = document.getElementById('statusMessage');

// Load existing API key on popup open
chrome.storage.local.get(['geminiApiKey'], (result) => {
  if (result.geminiApiKey) {
    apiKeyInput.value = result.geminiApiKey;
    showStatus('API key loaded ✓', 'success');
  }
});

// Save API key
saveBtn.addEventListener('click', () => {
  const apiKey = apiKeyInput.value.trim();
  
  if (!apiKey) {
    showStatus('Please enter an API key', 'error');
    return;
  }
  
  // Basic validation for Gemini API key format
  if (!apiKey.startsWith('AIza') && apiKey.length < 30) {
    showStatus('This doesn\'t look like a valid Gemini API key', 'error');
    return;
  }
  
  chrome.storage.local.set({ geminiApiKey: apiKey }, () => {
    showStatus('API key saved successfully! ✓', 'success');
    
    // Notify all tabs to reload the extension
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach(tab => {
        chrome.tabs.sendMessage(tab.id, { action: 'apiKeyUpdated' }, () => {
          // Ignore errors for tabs that don't have the content script
          chrome.runtime.lastError;
        });
      });
    });
  });
});

// Clear API key
clearBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to clear your API key?')) {
    chrome.storage.local.remove('geminiApiKey', () => {
      apiKeyInput.value = '';
      showStatus('API key cleared', 'success');
    });
  }
});

// Show status message
function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status ${type}`;
  statusMessage.classList.remove('hidden');
  
  setTimeout(() => {
    statusMessage.classList.add('hidden');
  }, 3000);
}

// Allow Enter key to save
apiKeyInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    saveBtn.click();
  }
});
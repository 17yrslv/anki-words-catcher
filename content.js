let currentSelection = null;
let popup = null;
let cachedSettings = null;
let cachedDecks = [];

function isExtensionContextError(error) {
  return /Extension context invalidated|context invalidated|Receiving end does not exist/i.test(error?.message || "");
}

function getExtensionContextError() {
  try {
    if (!chrome?.runtime?.id) {
      return new Error("Extension context invalidated. Reload this page after reloading the extension.");
    }
  } catch (_error) {
    return new Error("Extension context invalidated. Reload this page after reloading the extension.");
  }

  return null;
}

function sendRuntimeMessage(message) {
  return new Promise((resolve, reject) => {
    const contextError = getExtensionContextError();
    if (contextError) {
      reject(contextError);
      return;
    }

    try {
      chrome.runtime.sendMessage(message, (response) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          reject(new Error(lastError.message));
          return;
        }

        if (!response?.ok) {
          reject(new Error(response?.error || "Unknown extension error."));
          return;
        }

        resolve(response.result);
      });
    } catch (error) {
      reject(error);
    }
  });
}

function normalizeSelection(text) {
  return text.replace(/\s+/g, " ").trim();
}

function isWordLike(text) {
  return text.length > 0 && text.length <= 80 && !/[\r\n]/.test(text);
}

function getSelectionRect(selection) {
  if (!selection.rangeCount) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (!rect.width && !rect.height) {
    return null;
  }

  return rect;
}

function findContainerText(node) {
  const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  const container = element?.closest("p, li, blockquote, article, section, div, span");
  return normalizeSelection(container?.innerText || element?.innerText || document.body.innerText || "");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractSentence(selection) {
  if (!selection.rangeCount) {
    return "";
  }

  const word = normalizeSelection(selection.toString());
  const range = selection.getRangeAt(0);
  const text = findContainerText(range.commonAncestorContainer);
  if (!text) {
    return word;
  }

  const sentences = text.match(/[^.!?。！？]+[.!?。！？]?/g) || [text];
  const wordPattern = new RegExp(`\\b${escapeRegExp(word)}\\b`, "i");
  const sentence = sentences.find((item) => wordPattern.test(item)) || sentences.find((item) => item.toLowerCase().includes(word.toLowerCase()));

  return normalizeSelection(sentence || text.slice(0, 240));
}

function removePopup() {
  popup?.remove();
  popup = null;
}

function placePopup(rect) {
  const top = window.scrollY + rect.bottom + 8;
  const left = Math.min(window.scrollX + rect.left, window.scrollX + window.innerWidth - 344);
  popup.style.top = `${Math.max(window.scrollY + 8, top)}px`;
  popup.style.left = `${Math.max(window.scrollX + 8, left)}px`;
}

function createPopup() {
  removePopup();
  popup = document.createElement("div");
  popup.className = "awc-popup";
  document.documentElement.appendChild(popup);
}

function setStatus(message, className = "") {
  const status = popup?.querySelector(".awc-status");
  if (status) {
    status.className = `awc-hint awc-status ${className}`.trim();
    status.textContent = message;
  }
}

function setSelectOptions(select, values, selectedValue) {
  const uniqueValues = [...new Set([selectedValue, ...values].filter(Boolean))];
  select.replaceChildren(
    ...uniqueValues.map((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      option.selected = value === selectedValue;
      return option;
    })
  );
}

async function loadCardDefaults() {
  const settings = await sendRuntimeMessage({ type: "get-settings" });
  let decks = [];

  try {
    decks = await sendRuntimeMessage({ type: "get-anki-decks" });
  } catch (_error) {
    decks = [];
  }

  cachedSettings = settings;
  cachedDecks = decks;
  return { settings, decks };
}

function renderPreview() {
  if (!popup || !currentSelection) {
    return;
  }

  popup.innerHTML = `
    <div class="awc-header">
      <div class="awc-title">Anki Word Capture</div>
      <button class="awc-close" type="button" aria-label="Close">x</button>
    </div>
    <div class="awc-word"></div>
    <div class="awc-translation">Translating...</div>
    <div class="awc-sentence"></div>
    <div class="awc-hint awc-status">Press Alt+A to review before adding.</div>
  `;

  popup.querySelector(".awc-word").textContent = currentSelection.word;
  popup.querySelector(".awc-sentence").textContent = currentSelection.sentence;
  popup.querySelector(".awc-close").addEventListener("click", removePopup);
}

async function renderReview() {
  if (!popup || !currentSelection) {
    return;
  }

  popup.innerHTML = `
    <div class="awc-header">
      <div class="awc-title">Review Anki Card</div>
      <button class="awc-close" type="button" aria-label="Close">x</button>
    </div>
    <form class="awc-form">
      <label class="awc-field">
        <span class="awc-label">Deck</span>
        <select class="awc-input" name="deckName" required></select>
      </label>
      <label class="awc-field">
        <span class="awc-label">Word</span>
        <input class="awc-input" name="word" required>
      </label>
      <label class="awc-field">
        <span class="awc-label">Translation</span>
        <input class="awc-input" name="translation" required>
      </label>
      <label class="awc-field">
        <span class="awc-label">Sentence</span>
        <textarea class="awc-textarea" name="sentence" required></textarea>
      </label>
      <div class="awc-actions">
        <button class="awc-button awc-secondary" type="button" data-action="cancel">Cancel</button>
        <button class="awc-button" type="submit">Add to Anki</button>
      </div>
      <div class="awc-hint awc-status">Check the fields, then add the card.</div>
    </form>
  `;

  const form = popup.querySelector(".awc-form");
  const settings = cachedSettings || { deckName: "Default" };
  setSelectOptions(form.elements.deckName, cachedDecks, settings.deckName);
  form.elements.word.value = currentSelection.word;
  form.elements.translation.value = currentSelection.translation || "";
  form.elements.sentence.value = currentSelection.sentence || "";
  form.elements.translation.focus();
  form.elements.translation.select();

  popup.querySelector(".awc-close").addEventListener("click", removePopup);
  popup.querySelector("[data-action='cancel']").addEventListener("click", renderPreview);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("Adding card...");

    const card = {
      deckName: form.elements.deckName.value.trim(),
      word: form.elements.word.value.trim(),
      translation: form.elements.translation.value.trim(),
      sentence: form.elements.sentence.value.trim()
    };

    if (!card.word || !card.translation) {
      setStatus("Word and translation are required before adding a card.", "awc-error");
      return;
    }

    try {
      await sendRuntimeMessage({ type: "add-card", card });
      setStatus("Card added to Anki.", "awc-success");
      setTimeout(removePopup, 1200);
    } catch (error) {
      setStatus(error.message, "awc-error");
    }
  });
}

async function showSelectionPopup() {
  const selection = window.getSelection();
  const word = normalizeSelection(selection?.toString() || "");
  if (!selection || !isWordLike(word)) {
    return;
  }

  const rect = getSelectionRect(selection);
  if (!rect) {
    return;
  }

  currentSelection = {
    word,
    sentence: extractSentence(selection),
    translation: ""
  };

  createPopup();
  renderPreview();
  placePopup(rect);

  try {
    currentSelection.translation = await sendRuntimeMessage({ type: "translate", text: word });
    if (popup) {
      popup.querySelector(".awc-translation").textContent = currentSelection.translation;
    }
  } catch (error) {
    currentSelection.translation = "";
    if (popup) {
      popup.querySelector(".awc-translation").textContent = "Translation unavailable";
      popup.querySelector(".awc-translation").classList.add("awc-error");
      const message = isExtensionContextError(error)
        ? "Extension was reloaded. Reload this page to restore translation."
        : error.message;
      setStatus(message, "awc-error");
    }
  }
}

document.addEventListener("mouseup", () => {
  setTimeout(showSelectionPopup, 60);
});

document.addEventListener("mousedown", (event) => {
  if (popup && !popup.contains(event.target)) {
    removePopup();
  }
});

try {
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "open-review" && currentSelection) {
      loadCardDefaults()
        .catch(() => ({ settings: cachedSettings, decks: cachedDecks }))
        .then(() => renderReview());
    }
  });
} catch (_error) {
  // Existing pages keep an invalidated content script after the extension reloads.
}

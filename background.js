const DEFAULT_SETTINGS = {
  ankiConnectUrl: "http://localhost:8765",
  deckName: "Default",
  modelName: "Basic",
  wordField: "Front",
  translationField: "Back",
  sentenceField: "Back",
  tags: "chrome-extension, word-capture",
  sourceLang: "en",
  targetLang: "ru"
};

async function getSettings() {
  return await chrome.storage.sync.get(DEFAULT_SETTINGS);
}

async function translateText(text) {
  const settings = await getSettings();
  const langpair = `${settings.sourceLang}|${settings.targetLang}`;
  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", text);
  url.searchParams.set("langpair", langpair);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Translation request failed: ${response.status}`);
  }

  const payload = await response.json();
  const translatedText = payload?.responseData?.translatedText?.trim();
  if (!translatedText) {
    throw new Error("Translation service returned an empty result.");
  }

  return translatedText;
}

async function invokeAnki(action, params = {}) {
  const settings = await getSettings();
  const response = await fetch(settings.ankiConnectUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      action,
      version: 6,
      params
    })
  });

  if (!response.ok) {
    throw new Error(`AnkiConnect request failed: ${response.status}`);
  }

  const payload = await response.json();
  if (payload.error) {
    throw new Error(payload.error);
  }

  return payload.result;
}

function buildFields(settings, card) {
  const fields = {};

  function appendField(fieldName, value) {
    const cleanValue = String(value || "").trim();
    if (!fieldName || !cleanValue) {
      return;
    }

    fields[fieldName] = fields[fieldName]
      ? `${fields[fieldName]}<br><br>${cleanValue}`
      : cleanValue;
  }

  appendField(settings.wordField, card.word);
  appendField(settings.translationField, card.translation);
  appendField(settings.sentenceField, card.sentence ? `<small>${card.sentence}</small>` : "");

  return fields;
}

function ensureFirstModelField(fields, modelFields, card) {
  const firstField = modelFields[0];
  if (!firstField) {
    return fields;
  }

  if (!String(fields[firstField] || "").trim()) {
    fields[firstField] = card.word;
  }

  return fields;
}

function validateCard(card) {
  if (!card?.word?.trim()) {
    throw new Error("Word is required before adding a card.");
  }

  if (!card?.translation?.trim()) {
    throw new Error("Translation is required before adding a card.");
  }
}

async function addCard(card) {
  const settings = await getSettings();
  validateCard(card);

  const modelFields = await getAnkiModelFields(settings.modelName);
  const fields = ensureFirstModelField(buildFields(settings, card), modelFields, card);
  if (!Object.values(fields).some((value) => String(value || "").trim())) {
    throw new Error("Anki note fields are empty. Check selected model fields in settings.");
  }

  const tags = settings.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  return await invokeAnki("addNote", {
    note: {
      deckName: card.deckName || settings.deckName,
      modelName: settings.modelName,
      fields,
      tags
    }
  });
}

async function testAnkiConnection() {
  const version = await invokeAnki("version");
  return { version };
}

async function getAnkiModels() {
  return await invokeAnki("modelNames");
}

async function getAnkiDecks() {
  return await invokeAnki("deckNames");
}

async function getAnkiModelFields(modelName) {
  if (!modelName) {
    throw new Error("Model name is required.");
  }

  return await invokeAnki("modelFieldNames", { modelName });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message.type === "translate") {
      sendResponse({ ok: true, result: await translateText(message.text) });
      return;
    }

    if (message.type === "add-card") {
      sendResponse({ ok: true, result: await addCard(message.card) });
      return;
    }

    if (message.type === "get-settings") {
      sendResponse({ ok: true, result: await getSettings() });
      return;
    }

    if (message.type === "test-anki") {
      sendResponse({ ok: true, result: await testAnkiConnection() });
      return;
    }

    if (message.type === "get-anki-models") {
      sendResponse({ ok: true, result: await getAnkiModels() });
      return;
    }

    if (message.type === "get-anki-decks") {
      sendResponse({ ok: true, result: await getAnkiDecks() });
      return;
    }

    if (message.type === "get-anki-model-fields") {
      sendResponse({ ok: true, result: await getAnkiModelFields(message.modelName) });
      return;
    }

    sendResponse({ ok: false, error: "Unknown message type." });
  })().catch((error) => {
    sendResponse({ ok: false, error: error.message });
  });

  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "open-review") {
    return;
  }

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: "open-review" }).catch(() => {});
  }
});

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

const settingsForm = document.querySelector("#settings-form");
const settingsStatus = document.querySelector("#settings-status");
const connectionStatus = document.querySelector("#connection-status");
const deckSelect = settingsForm.elements.deckName;
const modelSelect = settingsForm.elements.modelName;
const fieldSelects = [
  settingsForm.elements.wordField,
  settingsForm.elements.translationField,
  settingsForm.elements.sentenceField
];

function sendRuntimeMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (!response?.ok) {
        reject(new Error(response?.error || "Unknown extension error."));
        return;
      }

      resolve(response.result);
    });
  });
}

function setMessage(element, message, type = "") {
  element.classList.remove("is-success", "is-error");
  if (type) {
    element.classList.add(type);
  }
  element.textContent = message;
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

function getCurrentSettingsFromForm() {
  return Object.fromEntries(new FormData(settingsForm).entries());
}

async function loadSettings() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);

  setSelectOptions(deckSelect, [], settings.deckName);
  setSelectOptions(modelSelect, [], settings.modelName);
  fieldSelects.forEach((select) => {
    setSelectOptions(select, [], settings[select.name]);
  });

  for (const [key, value] of Object.entries(settings)) {
    if (settingsForm.elements[key]) {
      settingsForm.elements[key].value = value;
    }
  }
}

async function loadDecksFromAnki() {
  setMessage(settingsStatus, "Loading decks from Anki...");

  try {
    await saveSettings();
    const selectedSettings = getCurrentSettingsFromForm();
    const decks = await sendRuntimeMessage({ type: "get-anki-decks" });
    const selectedDeck = decks.includes(selectedSettings.deckName) ? selectedSettings.deckName : decks[0];
    setSelectOptions(deckSelect, decks, selectedDeck);
    setMessage(settingsStatus, "Decks loaded from Anki.", "is-success");
  } catch (error) {
    setMessage(settingsStatus, `Could not load decks: ${error.message}`, "is-error");
  }
}

async function saveSettings() {
  const settings = getCurrentSettingsFromForm();
  await chrome.storage.sync.set(settings);
}

async function loadModelFields(modelName, selectedSettings = getCurrentSettingsFromForm()) {
  if (!modelName) {
    return;
  }

  setMessage(settingsStatus, `Loading fields for ${modelName}...`);

  try {
    await saveSettings();
    const fields = await sendRuntimeMessage({ type: "get-anki-model-fields", modelName });
    fieldSelects.forEach((select) => {
      setSelectOptions(select, fields, selectedSettings[select.name]);
    });
    setMessage(settingsStatus, `Fields loaded for ${modelName}.`, "is-success");
  } catch (error) {
    setMessage(settingsStatus, `Could not load fields: ${error.message}`, "is-error");
  }
}

async function loadModelsFromAnki() {
  setMessage(settingsStatus, "Loading models from Anki...");

  try {
    await saveSettings();
    const selectedSettings = getCurrentSettingsFromForm();
    const models = await sendRuntimeMessage({ type: "get-anki-models" });
    const selectedModel = models.includes(selectedSettings.modelName) ? selectedSettings.modelName : models[0];
    setSelectOptions(modelSelect, models, selectedModel);
    await loadModelFields(modelSelect.value, selectedSettings);
    setMessage(settingsStatus, "Models loaded from Anki.", "is-success");
  } catch (error) {
    setMessage(settingsStatus, `Could not load models: ${error.message}`, "is-error");
  }
}

async function testAnkiConnection(targetElement) {
  setMessage(targetElement, "Checking AnkiConnect...");

  try {
    await saveSettings();
    const result = await sendRuntimeMessage({ type: "test-anki" });
    setMessage(targetElement, `Connected. AnkiConnect version: ${result.version}.`, "is-success");
  } catch (error) {
    setMessage(targetElement, `Connection failed: ${error.message}`, "is-error");
  }
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const tabName = tab.dataset.tab;

    document.querySelectorAll(".tab").forEach((item) => {
      item.classList.toggle("is-active", item === tab);
    });

    document.querySelectorAll(".panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.panel === tabName);
    });
  });
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  await saveSettings();
  setMessage(settingsStatus, "Settings saved.", "is-success");
  setTimeout(() => setMessage(settingsStatus, ""), 1800);
});

document.querySelector("#test-anki").addEventListener("click", () => {
  testAnkiConnection(connectionStatus);
});

document.querySelector("#test-anki-settings").addEventListener("click", () => {
  testAnkiConnection(settingsStatus);
});

document.querySelector("#load-models").addEventListener("click", loadModelsFromAnki);

document.querySelector("#load-decks").addEventListener("click", loadDecksFromAnki);

modelSelect.addEventListener("change", async () => {
  await loadModelFields(modelSelect.value);
});

loadSettings().then(loadDecksFromAnki);

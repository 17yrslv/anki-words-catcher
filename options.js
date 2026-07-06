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

const form = document.querySelector("#options-form");
const status = document.querySelector("#status");

async function loadOptions() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  for (const [key, value] of Object.entries(settings)) {
    if (form.elements[key]) {
      form.elements[key].value = value;
    }
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const settings = Object.fromEntries(new FormData(form).entries());
  await chrome.storage.sync.set(settings);
  status.textContent = "Settings saved.";
  setTimeout(() => {
    status.textContent = "";
  }, 1800);
});

loadOptions();

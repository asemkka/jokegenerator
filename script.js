// Подставляем встроенные картинки и иконку сайта
document.querySelectorAll("[data-img]").forEach((el) => (el.src = IMG[el.dataset.img]));
document.querySelector("#favicon").href = IMG.grass;

// ---------- Настройки ----------
// Категории -> категории JokeAPI. null = шутки берутся только из локальных данных.
const CATEGORIES = [
  { id: "funny",       emoji: "😄", api: "Misc,Pun" },
  { id: "programming", emoji: "💻", api: "Programming" },
  { id: "school",      emoji: "🎓", api: null },
  { id: "minecraft",   icon: "grass", api: null },
  { id: "random",      emoji: "🎲", api: "Any" },
];

const I18N = {
  en: {
    navJokes: "Jokes", navFav: "Favorites", title: "Joke Generator",
    subtitle: "Choose a category and get a random joke!",
    generate: "Generate Joke", copy: "Copy", copied: "Copied!",
    funny: "Funny", programming: "Programming", school: "School", minecraft: "Minecraft", random: "Random",
    empty: "No favorites yet. Tap the heart on a joke to save it.",
    error: "Couldn't reach the joke API. Showing a saved joke instead.",
    viaApi: "Source: JokeAPI", viaLocal: "Source: built-in collection",
    start: "Press “Generate Joke”",
  },
  ru: {
    navJokes: "Шутки", navFav: "Избранное", title: "Генератор шуток",
    subtitle: "Выберите категорию и получите случайную шутку!",
    generate: "Сгенерировать шутку", copy: "Копировать", copied: "Скопировано!",
    funny: "Смешные", programming: "Программирование", school: "Школа", minecraft: "Майнкрафт", random: "Случайная",
    empty: "Пока пусто. Нажмите на сердечко у шутки, чтобы сохранить её.",
    error: "Не удалось связаться с API. Показана шутка из коллекции.",
    viaApi: "Источник: JokeAPI", viaLocal: "Источник: встроенная коллекция",
    start: "Нажмите «Сгенерировать шутку»",
  },
};

// Локальные шутки: для категорий без API, русского языка (JokeAPI его не поддерживает) и на случай ошибки сети.
const LOCAL = {
  en: {
    funny: [
      ["Why don't scientists trust atoms?", "Because they make up everything!"],
      ["What do you call a fake noodle?", "An impasta!"],
      ["Why did the scarecrow win an award?", "Because he was outstanding in his field!"],
    ],
    programming: [
      ["Why do programmers prefer dark mode?", "Because light attracts bugs!"],
      ["How many programmers does it take to change a light bulb?", "None, that's a hardware problem."],
      ["Why did the developer go broke?", "He used up all his cache."],
    ],
    school: [
      ["Why was the math book sad?", "It had too many problems."],
      ["Why did the student eat his homework?", "The teacher said it was a piece of cake."],
      ["Why is the library so tall?", "Because it has many stories!"],
    ],
    minecraft: [
      ["Why did the Minecraft player bring a ladder?", "Because they wanted to reach new heights! ⛏️"],
      ["Why don't creepers ever win at hide and seek?", "They always give themselves away with a hiss."],
      ["What's a Minecraft player's favorite music?", "Anything with a lot of blocks and bass."],
      ["Why did the zombie go to the village?", "He heard the doors were always open."],
    ],
  },
  ru: {
    funny: [
      ["Почему программисты путают Хэллоуин и Рождество?", "Потому что 31 Oct = 25 Dec."],
      ["Что сказал ноль восьмёрке?", "Классный пояс!"],
      ["Почему кот сидит на ноутбуке?", "Ему нравится тёплый процессор."],
    ],
    programming: [
      ["Почему программисты любят тёмную тему?", "Потому что свет привлекает баги!"],
      ["Сколько программистов нужно, чтобы поменять лампочку?", "Ни одного, это аппаратная проблема."],
      ["Что сказал один массив другому?", "Давай держаться вместе, а то индексы разъедутся."],
    ],
    school: [
      ["Почему учебник по математике грустный?", "У него слишком много задач."],
      ["Почему ученик положил учебник под подушку?", "Хотел выучить урок во сне."],
      ["Что получится, если скрестить школьника и будильник?", "Каникулы."],
    ],
    minecraft: [
      ["Зачем игрок в Майнкрафте взял лестницу?", "Чтобы достичь новых высот! ⛏️"],
      ["Почему крипер никогда не выигрывает в прятки?", "Он всегда выдаёт себя шипением."],
      ["Что сказал алмаз железной руде?", "Не завидуй, у каждого своя глубина."],
      ["Почему зомби пришёл в деревню?", "Он слышал, что там всегда открыты двери."],
    ],
  },
};

// ---------- Состояние ----------
const $ = (s) => document.querySelector(s);
const state = {
  lang: localStorage.getItem("jg-lang") || "en",
  cat: "funny",
  joke: null, // { q, a, src }
  favs: JSON.parse(localStorage.getItem("jg-favs") || "[]"),
};
const t = (k) => I18N[state.lang][k];
const jokeKey = (j) => j.q + "||" + j.a;

// ---------- Получение шутки ----------
function localJoke(cat) {
  const pool = cat === "random"
    ? Object.values(LOCAL[state.lang]).flat()
    : LOCAL[state.lang][cat];
  const [q, a] = pool[Math.floor(Math.random() * pool.length)];
  return { q, a, src: "local" };
}

async function apiJoke(apiCat) {
  const url = `https://v2.jokeapi.dev/joke/${apiCat}?lang=en&safe-mode&blacklistFlags=nsfw,religious,political,racist,sexist,explicit`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const d = await res.json();
  if (d.error) throw new Error(d.message);
  return d.type === "twopart"
    ? { q: d.setup, a: d.delivery, src: "api" }
    : { q: d.joke, a: "", src: "api" };
}

async function generate() {
  const cat = CATEGORIES.find((c) => c.id === state.cat);
  const btn = $("#genBtn"), card = $("#card");
  btn.disabled = true; card.classList.add("loading");
  let note = "";
  try {
    // API работает только для английского языка и категорий с api != null
    if (state.lang === "en" && cat.api) {
      state.joke = await apiJoke(cat.api);
    } else {
      state.joke = localJoke(state.cat);
    }
  } catch (e) {
    console.error(e);
    state.joke = localJoke(state.cat);
    note = t("error");
  }
  btn.disabled = false; card.classList.remove("loading");
  renderJoke(note);
}

// ---------- Отрисовка ----------
function renderCats() {
  $("#cats").innerHTML = "";
  CATEGORIES.forEach((c) => {
    const b = document.createElement("button");
    b.className = "cat" + (c.id === state.cat ? " active" : "");
    const ico = c.icon ? document.createElement("img") : document.createElement("span");
    if (c.icon) { ico.src = IMG[c.icon]; ico.alt = ""; ico.className = "cat-ico"; }
    else { ico.textContent = c.emoji; ico.className = "cat-emoji"; }
    b.append(ico, t(c.id));
    b.onclick = () => { state.cat = c.id; renderCats(); generate(); };
    $("#cats").appendChild(b);
  });
}

function renderJoke(note = "") {
  const j = state.joke;
  $("#jokeQ").textContent = j ? j.q : t("start");
  $("#jokeA").textContent = j ? j.a : "";
  const on = j && state.favs.some((f) => f.key === jokeKey(j));
  const fb = $("#favBtn");
  fb.textContent = on ? "♥" : "♡";
  fb.classList.toggle("on", !!on);
  $("#source").textContent = note || (j ? t(j.src === "api" ? "viaApi" : "viaLocal") : "");
}

function renderFavs() {
  const list = $("#favList");
  list.innerHTML = "";
  if (!state.favs.length) {
    list.innerHTML = `<p class="empty">${t("empty")}</p>`;
    return;
  }
  state.favs.forEach((f) => {
    const el = document.createElement("div");
    el.className = "fav-item";
    const text = document.createElement("div");
    const q = document.createElement("p"); q.textContent = f.q;
    const a = document.createElement("p"); a.textContent = f.a;
    text.append(q, a);
    const rm = document.createElement("button");
    rm.textContent = "♥";
    rm.setAttribute("aria-label", "Remove");
    rm.onclick = () => { state.favs = state.favs.filter((x) => x.key !== f.key); saveFavs(); renderFavs(); renderJoke(); };
    el.append(text, rm);
    list.appendChild(el);
  });
}

function applyI18n() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === state.lang));
  renderCats(); renderJoke(); renderFavs();
}

// ---------- События ----------
function saveFavs() { localStorage.setItem("jg-favs", JSON.stringify(state.favs)); }

$("#genBtn").onclick = generate;

$("#favBtn").onclick = () => {
  if (!state.joke) return;
  const key = jokeKey(state.joke);
  const i = state.favs.findIndex((f) => f.key === key);
  if (i >= 0) state.favs.splice(i, 1);
  else state.favs.unshift({ key, q: state.joke.q, a: state.joke.a });
  saveFavs(); renderJoke(); renderFavs();
};

$("#copyBtn").onclick = async () => {
  if (!state.joke) return;
  const text = `${state.joke.q}\n${state.joke.a}`.trim();
  try { await navigator.clipboard.writeText(text); } catch { /* старые браузеры */ }
  $("#copyLabel").textContent = t("copied");
  setTimeout(() => ($("#copyLabel").textContent = t("copy")), 1500);
};

document.querySelectorAll(".lang-btn").forEach((b) => {
  b.onclick = () => {
    state.lang = b.dataset.lang;
    localStorage.setItem("jg-lang", state.lang);
    state.joke = null;
    applyI18n();
  };
});

document.querySelectorAll(".nav-btn").forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll(".nav-btn").forEach((x) => x.classList.toggle("active", x === b));
    $("#view-jokes").hidden = b.dataset.view !== "jokes";
    $("#view-favorites").hidden = b.dataset.view !== "favorites";
    if (b.dataset.view === "favorites") renderFavs();
  };
});

applyI18n();
generate();

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

let supabaseClient = null;
let currentUser = null;
let currentPage = "lessons";
let authMode = "login";
let modulesData = [];
let lessonsData = [];
let completedLessonIds = new Set();
let activeLesson = null;
let activeQuestions = [];
let questionIndex = 0;
let selectedAnswers = new Map();
let guestCompleted = new Set();

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function initSupabase() {
  const key = window.SUPABASE_PUBLISHABLE_KEY;
  if (!window.supabase || !window.SUPABASE_URL || !key || key.startsWith("ВСТАВЬ_")) {
    console.warn("Заполните supabase-config.js: URL и publishable/anon key.");
    return;
  }
  supabaseClient = window.supabase.createClient(window.SUPABASE_URL, key);
}
function updateHeader() {
  $("#userEmail").textContent = currentUser ? (currentUser.email || "") : "";
  $("#openAuth").textContent = currentUser ? "Аккаунт" : "Войти";
  $("#openRegister").style.display = currentUser ? "none" : "";
}
async function loadProgress() {
  completedLessonIds = new Set();
  if (!supabaseClient || !currentUser) return;
  const { data, error } = await supabaseClient
    .from("lesson_progress").select("lesson_id");
  if (error) { console.error(error); toast("Не удалось загрузить прогресс"); return; }
  completedLessonIds = new Set((data || []).map(row => row.lesson_id));
}
async function loadCourse() {
  if (!supabaseClient) {
    $("#moduleGrid").innerHTML = '<div class="empty-state">Сначала укажите SUPABASE_URL и SUPABASE_PUBLISHABLE_KEY в файле supabase-config.js.</div>';
    return;
  }
  $("#moduleGrid").innerHTML = '<div class="empty-state">Загружаем учебные материалы…</div>';
  const [{data: mods, error: modError}, {data: lessons, error: lessonError}] = await Promise.all([
    supabaseClient.from("modules").select("id,title,description,sort_order").eq("is_published", true).order("sort_order"),
    supabaseClient.from("lessons").select("id,module_id,title,description,sort_order").eq("is_published", true).order("sort_order")
  ]);
  if (modError || lessonError) {
    console.error(modError || lessonError);
    $("#moduleGrid").innerHTML = '<div class="empty-state">Не удалось загрузить модули и уроки. Проверьте названия полей и RLS-политики в Supabase.</div>';
    return;
  }
  modulesData = mods || [];
  lessonsData = lessons || [];
  await loadProgress();
  renderModules();
  updateStats();
}
function renderModules() {
  const tones = ["module-blue","module-green","module-orange"];
  const icons = ["📘","🧭","🏆"];
  if (!modulesData.length) {
    $("#moduleGrid").innerHTML = '<div class="empty-state">Пока нет опубликованных модулей.</div>';
    return;
  }
  $("#moduleGrid").innerHTML = modulesData.map((m, index) => {
    const lessons = lessonsData.filter(l => l.module_id === m.id);
    const done = lessons.filter(l => completedLessonIds.has(l.id)).length;
    const percent = lessons.length ? Math.round(done / lessons.length * 100) : 0;
    const finished = lessons.length > 0 && done === lessons.length;
    return `<article class="module-card ${finished ? "is-complete" : ""}">
      <div class="module-cover ${tones[index % tones.length]}"><span>${icons[index % icons.length]}</span><small>МОДУЛЬ ${index + 1}</small>${finished ? '<b class="complete-stamp">✓ ЗАВЕРШЁН</b>' : ""}</div>
      <div class="module-body"><span class="module-label">УЧЕБНЫЙ МОДУЛЬ</span>
        <h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.description || "Учебные материалы модуля.")}</p>
        <div class="module-progress-head"><span>Прогресс</span><b>${percent}%</b></div>
        <div class="module-progress"><span style="width:${percent}%"></span></div>
        <div class="module-foot"><span>${done} из ${lessons.length} уроков</span><span class="${finished ? "done-tag" : "planned-tag"}">${finished ? "Все пройдены ✓" : "Открыть уроки"}</span></div>
        <div class="lesson-list">${lessons.length ? lessons.map(l => `<button class="lesson-row ${completedLessonIds.has(l.id) ? "lesson-done" : ""}" data-lesson="${escapeHtml(l.id)}"><span class="lesson-state">${completedLessonIds.has(l.id) ? "✓" : "›"}</span><span>${escapeHtml(l.title)}</span><small>${completedLessonIds.has(l.id) ? "Пройдено" : "Начать"}</small></button>`).join("") : '<div class="no-lessons">В этом модуле пока нет опубликованных уроков.</div>'}</div>
      </div></article>`;
  }).join("");
  $$("[data-lesson]").forEach(btn => btn.addEventListener("click", () => openLesson(btn.dataset.lesson)));
}
function updateStats() {
  const total = lessonsData.length;
  const done = completedLessonIds.size;
  const percent = total ? Math.round(done / total * 100) : 0;
  $("#moduleCount").textContent = modulesData.length;
  $("#completedCount").textContent = done;
  $("#totalProgress").textContent = percent + "%";
  $("#heroProgress").textContent = percent + "%";
}
async function openLesson(id) {
  const lesson = lessonsData.find(l => l.id === id);
  if (!lesson) return;
  activeLesson = lesson;
  $("#lessonKicker").textContent = "УЧЕБНЫЙ УРОК";
  $("#lessonTitle").textContent = lesson.title;
  $("#lessonContent").textContent = lesson.description || "";
  $("#lessonQuestions").innerHTML = '<div class="empty-state">Загрузка заданий…</div>';
  $("#lessonActions").innerHTML = "";
  $("#lessonModal").classList.add("open");
  const {data: questions, error} = await supabaseClient.from("questions")
    .select("id,question_text,question_type,explanation,sort_order")
    .eq("lesson_id", id).eq("is_published", true).order("sort_order");
  if (error) {
    console.error(error);
    $("#lessonQuestions").innerHTML = '<div class="empty-state">Не удалось загрузить вопросы. Проверьте структуру таблицы questions.</div>';
    return;
  }
  activeQuestions = questions || [];
  if (!activeQuestions.length) {
    $("#lessonQuestions").innerHTML = '<div class="empty-state">В этом уроке пока нет опубликованных вопросов.</div>';
    $("#lessonActions").innerHTML = '<button class="primary-btn" id="markLessonDone">Отметить урок пройденным</button>';
    $("#markLessonDone").addEventListener("click", () => finishLesson());
    return;
  }
  questionIndex = 0;
  selectedAnswers = new Map();
  await renderQuestion();
}
async function renderQuestion() {
  const q = activeQuestions[questionIndex];
  const {data: options, error} = await supabaseClient.from("answer_options")
    .select("id,option_text,sort_order").eq("question_id", q.id).order("sort_order");
  if (error) {
    console.error(error);
    $("#lessonQuestions").innerHTML = '<div class="empty-state">Не удалось загрузить варианты ответа.</div>';
    return;
  }
  const selected = selectedAnswers.get(q.id) || [];
  $("#lessonQuestions").innerHTML = `
    <div class="quiz-progress"><span style="width:${(questionIndex+1)/activeQuestions.length*100}%"></span></div>
    <div class="question-count">ВОПРОС ${questionIndex+1} ИЗ ${activeQuestions.length}</div>
    <div class="question">${escapeHtml(q.question_text)}</div>
    <div class="answer-list">${(options || []).map(o => `<label class="answer-option ${selected.includes(o.id) ? "selected" : ""}"><input type="${q.question_type === "multiple" ? "checkbox" : "radio"}" name="answer" value="${escapeHtml(o.id)}" ${selected.includes(o.id) ? "checked" : ""}><span>${escapeHtml(o.option_text)}</span></label>`).join("")}</div>`;
  $$(".answer-option input").forEach(input => input.addEventListener("change", () => {
    let values = selectedAnswers.get(q.id) || [];
    if (q.question_type === "multiple") values = input.checked ? [...values, input.value] : values.filter(v => v !== input.value);
    else values = [input.value];
    selectedAnswers.set(q.id, values);
    $$(".answer-option").forEach(label => label.classList.toggle("selected", label.querySelector("input").checked));
  }));
  $("#lessonActions").innerHTML = `<span class="muted">${q.question_type === "multiple" ? "Можно выбрать несколько ответов" : "Выбери один ответ"}</span><button class="primary-btn" id="nextQuestion">${questionIndex === activeQuestions.length-1 ? "Завершить урок" : "Далее →"}</button>`;
  $("#nextQuestion").addEventListener("click", async () => {
    if (!(selectedAnswers.get(q.id) || []).length) { toast("Выбери ответ"); return; }
    if (questionIndex < activeQuestions.length - 1) { questionIndex++; await renderQuestion(); }
    else await submitLessonAnswers();
  });
}
async function submitLessonAnswers() {
  const submit = $("#nextQuestion");
  if (submit) submit.disabled = true;
  let allCorrect = true;
  for (const q of activeQuestions) {
    const selected = selectedAnswers.get(q.id) || [];
    const {data, error} = await supabaseClient.rpc("check_question_answer", {
      p_question_id: q.id,
      p_selected_option_ids: selected
    });
    if (error) { console.error(error); toast("Не удалось проверить ответы"); if (submit) submit.disabled = false; return; }
    if (data !== true) allCorrect = false;
  }
  if (!allCorrect) {
    $("#lessonQuestions").innerHTML = '<div class="result-note"><strong>Пока не все ответы правильные.</strong><br>Повтори материал и попробуй ещё раз.</div>';
    $("#lessonActions").innerHTML = '<button class="primary-btn" id="retryLesson">Попробовать ещё раз</button>';
    $("#retryLesson").addEventListener("click", () => { questionIndex = 0; selectedAnswers = new Map(); renderQuestion(); });
    return;
  }
  await finishLesson();
}
async function finishLesson() {
  if (currentUser) {
    const {data, error} = await supabaseClient.rpc("complete_lesson", {p_lesson_id: activeLesson.id});
    if (error || data !== true) {
      console.error(error);
      toast("Не удалось сохранить прохождение");
      return;
    }
    completedLessonIds.add(activeLesson.id);
    toast("Урок пройден! Прогресс сохранён 🎉");
  } else {
    guestCompleted.add(activeLesson.id);
    toast("Урок пройден! Войди в аккаунт, чтобы сохранить прогресс.");
  }
  $("#lessonModal").classList.remove("open");
  renderModules(); updateStats();
}
function setPage(next) {
  currentPage = next;
  $$(".side-link").forEach(b => b.classList.toggle("active", b.dataset.page === next));
  $("#sidebar").classList.remove("show");
  $("#hero").style.display = next === "lessons" ? "flex" : "none";
  $("#stats").style.display = next === "lessons" ? "grid" : "none";
  $(".bottom-banner").style.display = next === "lessons" ? "flex" : "none";
  $("#refreshButton").style.display = next === "lessons" ? "" : "none";
  const titles = {lessons:"Учебные модули",results:"Мои результаты",rating:"Рейтинг учеников",profile:"Мой профиль"};
  $("#sectionTitle").textContent = titles[next];
  $("#moduleGrid").style.display = next === "lessons" ? "grid" : "none";
  $("#sectionIntro").textContent = next === "lessons" ? "Выбирай урок, изучай материал и проверяй свои знания." : "";
  if (next === "lessons") loadCourse();
  if (next === "results") renderResults();
  if (next === "rating") renderRating();
  if (next === "profile") renderProfile();
  $("#modules").scrollIntoView({behavior:"smooth", block:"start"});
}
async function renderResults() {
  if (!currentUser) { $("#secondaryContent").innerHTML = '<div class="empty-state">Войди в аккаунт, чтобы увидеть сохранённые результаты и прогресс.</div>'; return; }
  const rows = lessonsData.filter(l => completedLessonIds.has(l.id));
  $("#secondaryContent").innerHTML = rows.length ? `<div class="results-list">${rows.map(l => `<div class="result-row"><span class="result-check">✓</span><div><b>${escapeHtml(l.title)}</b><small>Урок завершён</small></div><span class="done-tag">Пройдено</span></div>`).join("")}</div>` : '<div class="empty-state">Ты пока не завершил ни одного урока. Начни с первого!</div>';
}
async function renderRating() {
  $("#secondaryContent").innerHTML = '<div class="empty-state">Загружаем рейтинг…</div>';
  const {data, error} = await supabaseClient.rpc("get_leaderboard");
  if (error) {
    console.error(error);
    $("#secondaryContent").innerHTML = '<div class="empty-state">Не удалось загрузить рейтинг. Проверьте SQL-функцию get_leaderboard.</div>';
    return;
  }
  const rows = data || [];
  $("#secondaryContent").innerHTML = rows.length ? `<div class="rating-panel"><div class="rating-heading"><b>Место</b><b>Ученик</b><b>Уроки</b></div>${rows.map((r,i) => `<div class="rating-row"><strong class="rank rank-${i+1}">${i+1}</strong><span class="rating-name">${escapeHtml(r.display_name)}</span><b>${r.completed_lessons}</b></div>`).join("")}</div>` : '<div class="empty-state">Рейтинг пока пуст. Пройди первый урок!</div>';
}
async function renderProfile() {
  if (!currentUser) {
    $("#secondaryContent").innerHTML = '<div class="profile-panel"><div class="profile-avatar">♙</div><div><h3>Гость</h3><p>Войдите или зарегистрируйтесь, чтобы сохранять прогресс и попасть в рейтинг.</p><button class="primary-btn small" id="profileLogin">Войти / зарегистрироваться</button></div></div>';
    $("#profileLogin").addEventListener("click", () => openAuth("login"));
    return;
  }
  const {data: profile} = await supabaseClient.from("profiles").select("display_name").eq("id", currentUser.id).maybeSingle();
  const name = profile?.display_name || currentUser.email;
  $("#secondaryContent").innerHTML = `<div class="profile-panel"><div class="profile-avatar">♙</div><div><h3>${escapeHtml(name)}</h3><p>${escapeHtml(currentUser.email)} · Пройдено уроков: ${completedLessonIds.size}</p><button class="primary-btn small" id="logoutBtn">Выйти из аккаунта</button></div></div>`;
  $("#logoutBtn").addEventListener("click", signOut);
}
function openAuth(mode) {
  authMode = mode;
  $("#authTitle").textContent = mode === "login" ? "Вход в аккаунт" : "Создать аккаунт";
  $("#authSubtitle").textContent = mode === "login" ? "Продолжай учиться и сохраняй результаты" : "Создай профиль ученика";
  $("#authSubmit").textContent = mode === "login" ? "Войти" : "Зарегистрироваться";
  $("#nameField").hidden = mode !== "register";
  $("#authSwitch").innerHTML = mode === "login"
    ? 'Нет аккаунта? <button id="switchAuth" type="button">Зарегистрироваться</button>'
    : 'Уже есть аккаунт? <button id="switchAuth" type="button">Войти</button>';
  $("#authModal").classList.add("open");
  $("#switchAuth").addEventListener("click", () => openAuth(authMode === "login" ? "register" : "login"));
}
async function handleAuth(event) {
  event.preventDefault();
  if (!supabaseClient) { toast("Заполни supabase-config.js"); return; }
  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const submit = $("#authSubmit");
  submit.disabled = true;
  try {
    let result;
    if (authMode === "register") {
      const displayName = $("#authName").value.trim() || "Ученик";
      result = await supabaseClient.auth.signUp({email, password, options:{data:{display_name:displayName}}});
    } else {
      result = await supabaseClient.auth.signInWithPassword({email, password});
    }
    if (result.error) throw result.error;
    if (authMode === "register" && !result.data.session) {
      toast("Аккаунт создан, но требуется подтверждение email. Для регистрации без письма отключи Confirm email в Supabase.");
    } else {
      currentUser = result.data.user || result.data.session?.user || null;
      $("#authModal").classList.remove("open");
      updateHeader();
      await loadCourse();
      toast(authMode === "register" ? "Регистрация прошла успешно" : "Ты вошёл в аккаунт");
      if (currentPage !== "lessons") setPage(currentPage);
    }
  } catch (e) { toast(e.message || "Ошибка авторизации"); }
  finally { submit.disabled = false; }
}
async function signOut() {
  const {error} = await supabaseClient.auth.signOut();
  if (error) { toast(error.message); return; }
  currentUser = null;
  completedLessonIds = new Set();
  updateHeader(); await loadCourse(); setPage("profile");
  toast("Ты вышел из аккаунта");
}

$$(".side-link").forEach(b => b.addEventListener("click", () => setPage(b.dataset.page)));
$$("[data-scroll]").forEach(b => b.addEventListener("click", () => $("#modules").scrollIntoView({behavior:"smooth"})));
$("#mobileMenu").addEventListener("click", () => $("#sidebar").classList.toggle("show"));
$("#openAuth").addEventListener("click", () => currentUser ? setPage("profile") : openAuth("login"));
$("#openRegister").addEventListener("click", () => openAuth("register"));
$("#authForm").addEventListener("submit", handleAuth);
$("#refreshButton").addEventListener("click", loadCourse);
$$("[data-close]").forEach(b => b.addEventListener("click", () => b.closest(".modal").classList.remove("open")));
$$(".modal").forEach(m => m.addEventListener("click", e => { if (e.target === m) m.classList.remove("open"); }));

// Public hook for a future/custom lesson flow: call completeCurrentLesson() only after
// the lesson's own validation has succeeded. The built-in quiz calls the same routine.
window.completeCurrentLesson = async () => {
  if (!activeLesson) return false;
  await finishLesson();
  return true;
};

async function start() {
  initSupabase();
  updateHeader();
  if (!supabaseClient) {
    $("#moduleGrid").innerHTML = '<div class="empty-state">Заполни файл supabase-config.js данными своего проекта Supabase.</div>';
    return;
  }
  const {data:{session}} = await supabaseClient.auth.getSession();
  currentUser = session?.user || null;
  updateHeader();
  await loadCourse();
  supabaseClient.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    updateHeader();
    await loadCourse();
    if (currentPage === "profile") renderProfile();
  });
}
start();

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const modules = [
  {id:1,title:"Модуль 1",subtitle:"Первый учебный модуль",description:"Здесь будут собраны первые уроки курса.",icon:"📘",tone:"module-blue",lessons:"Уроки добавим позже"},
  {id:2,title:"Модуль 2",subtitle:"Второй учебный модуль",description:"Следующий этап обучения с отдельным прогрессом.",icon:"🧭",tone:"module-green",lessons:"Уроки добавим позже"},
  {id:3,title:"Модуль 3",subtitle:"Третий учебный модуль",description:"Заключительный модуль и итоговые задания.",icon:"🏆",tone:"module-orange",lessons:"Уроки добавим позже"}
];

let supabaseClient = null;
let currentUser = null;
let page = "lessons";
let authMode = "login";

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function initSupabase() {
  const key = window.SUPABASE_PUBLISHABLE_KEY;
  if (!window.supabase || !window.SUPABASE_URL || !key || key.startsWith("ВСТАВЬ_")) {
    console.warn("Supabase: вставьте прежний publishable key в supabase-config.js");
    return;
  }
  supabaseClient = window.supabase.createClient(window.SUPABASE_URL, key);
}

function renderModules() {
  $("#moduleGrid").innerHTML = modules.map((m) => `
    <article class="module-card">
      <div class="module-cover ${m.tone}"><span>${m.icon}</span><small>МОДУЛЬ ${m.id}</small></div>
      <div class="module-body"><span class="module-label">УЧЕБНЫЙ МОДУЛЬ</span>
        <h3>${m.title}</h3><h4>${m.subtitle}</h4><p>${m.description}</p>
        <div class="module-progress-head"><span>Прогресс</span><b>0%</b></div>
        <div class="module-progress"><span style="width:0%"></span></div>
        <div class="module-foot"><span>${m.lessons}</span><span class="planned-tag">Скоро</span></div>
      </div>
    </article>`).join("");
}
function setPage(next) {
  page = next;
  $$(".side-link").forEach((b) => b.classList.toggle("active", b.dataset.page === next));
  $("#sidebar").classList.remove("show");
  $("#hero").style.display = next === "lessons" ? "flex" : "none";
  $("#stats").style.display = next === "lessons" ? "grid" : "none";
  $(".bottom-banner").style.display = next === "lessons" ? "flex" : "none";
  const titles = {lessons:"Три учебных модуля",results:"Мои результаты",rating:"Рейтинг",profile:"Мой профиль"};
  $("#sectionTitle").textContent = titles[next];
  const secondary = $("#secondaryContent");
  if (next === "lessons") {
    $("#sectionIntro").textContent = "Каждый модуль будет содержать последовательность уроков и собственную шкалу прогресса. Наполнение и систему учёта прогресса добавим следующим этапом.";
    $("#moduleGrid").style.display = "grid"; secondary.innerHTML = "";
  } else {
    $("#moduleGrid").style.display = "none";
    $("#sectionIntro").textContent = "";
    if (next === "results") secondary.innerHTML = '<div class="empty-state">Результаты прохождения уроков появятся здесь после запуска системы уроков.</div>';
    if (next === "rating") secondary.innerHTML = '<div class="empty-state">Общий рейтинг учеников подключим после настройки профилей и хранения результатов в Supabase.</div>';
    if (next === "profile") secondary.innerHTML = `<div class="profile-panel"><div class="profile-avatar">♙</div><div><h3>${currentUser ? escapeHtml(currentUser.email) : "Гость"}</h3><p>${currentUser ? "Вы вошли в свой аккаунт." : "Войдите или зарегистрируйтесь, чтобы пользоваться личным кабинетом."}</p>${currentUser ? '<button class="primary-btn small" id="logoutBtn">Выйти из аккаунта</button>' : '<button class="primary-btn small" id="profileLogin">Войти / зарегистрироваться</button>'}</div></div>`;
    $("#logoutBtn")?.addEventListener("click", signOut);
    $("#profileLogin")?.addEventListener("click", () => openAuth("login"));
  }
  $("#modules").scrollIntoView({behavior:"smooth",block:"start"});
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function openAuth(mode) {
  authMode = mode;
  $("#authTitle").textContent = mode === "login" ? "Вход в аккаунт" : "Создать аккаунт";
  $("#authSubtitle").textContent = mode === "login" ? "Продолжай учиться и сохраняй результаты" : "Создай аккаунт на образовательной платформе";
  $("#authSubmit").textContent = mode === "login" ? "Войти" : "Зарегистрироваться";
  $("#authSwitch").innerHTML = mode === "login"
    ? 'Нет аккаунта? <button id="switchAuth" type="button">Зарегистрироваться</button>'
    : 'Уже есть аккаунт? <button id="switchAuth" type="button">Войти</button>';
  $("#authModal").classList.add("open");
  $("#switchAuth").addEventListener("click", () => openAuth(authMode === "login" ? "register" : "login"));
}
async function refreshSession() {
  if (!supabaseClient) return;
  const {data, error} = await supabaseClient.auth.getSession();
  if (error) { console.error(error); return; }
  currentUser = data.session?.user || null;
  updateHeader();
}
function updateHeader() {
  $("#userEmail").textContent = currentUser ? currentUser.email : "";
  $("#openAuth").textContent = currentUser ? "Аккаунт" : "Войти";
  $("#openRegister").style.display = currentUser ? "none" : "";
}
async function handleAuth(event) {
  event.preventDefault();
  if (!supabaseClient) {
    toast("Добавьте прежний publishable key в supabase-config.js");
    return;
  }
  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const submit = $("#authSubmit");
  submit.disabled = true;
  try {
    let result;
    if (authMode === "register") {
      result = await supabaseClient.auth.signUp({email, password});
    } else {
      result = await supabaseClient.auth.signInWithPassword({email, password});
    }
    if (result.error) throw result.error;
    if (authMode === "register" && !result.data.session) {
      toast("Аккаунт создан, но Supabase ожидает подтверждение почты. Проверьте настройку Confirm email.");
    } else {
      currentUser = result.data.user || result.data.session?.user || null;
      updateHeader();
      $("#authModal").classList.remove("open");
      toast(authMode === "register" ? "Регистрация прошла успешно" : "Вы успешно вошли");
      if (page === "profile") setPage("profile");
    }
  } catch (error) {
    toast(error.message || "Не удалось выполнить вход");
  } finally {
    submit.disabled = false;
  }
}
async function signOut() {
  if (!supabaseClient) return;
  const {error} = await supabaseClient.auth.signOut();
  if (error) { toast(error.message); return; }
  currentUser = null; updateHeader(); setPage("profile"); toast("Вы вышли из аккаунта");
}

$$(".side-link").forEach((b) => b.addEventListener("click", () => setPage(b.dataset.page)));
$$("[data-scroll]").forEach((b) => b.addEventListener("click", () => $("#modules").scrollIntoView({behavior:"smooth"})));
$("#mobileMenu").addEventListener("click", () => $("#sidebar").classList.toggle("show"));
$("#openAuth").addEventListener("click", () => currentUser ? setPage("profile") : openAuth("login"));
$("#openRegister").addEventListener("click", () => openAuth("register"));
$("#authForm").addEventListener("submit", handleAuth);
$$("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest(".modal").classList.remove("open")));
$$(".modal").forEach((m) => m.addEventListener("click", (e) => {if (e.target === m) m.classList.remove("open");}));
initSupabase();
renderModules();
updateHeader();
refreshSession();
if (supabaseClient) supabaseClient.auth.onAuthStateChange((_event, session) => {currentUser = session?.user || null; updateHeader();});

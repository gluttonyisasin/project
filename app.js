const tests = [
 {id:1,title:"Итоговый тест по окружающему миру",subject:"Окружающий мир",category:"world",grade:4,quarter:"2 четверть",questions:13,icon:"🌍",cover:"world",desc:"Проверь знания о природе, растениях, животных и окружающем мире.",items:[["Какая планета является нашим домом?",["Марс","Земля","Венера"],1],["Что необходимо растениям для роста?",["Свет, вода и воздух","Только песок","Только темнота"],0],["Как называется звезда, которая освещает Землю?",["Полярная звезда","Солнце","Сириус"],1]]},
 {id:2,title:"Таблица умножения",subject:"Математика",category:"math",grade:3,quarter:"Повторение",questions:10,icon:"➗",cover:"math",desc:"Тренируй устный счёт и закрепляй таблицу умножения.",items:[["Сколько будет 7 × 8?",["54","56","64"],1],["Сколько будет 9 × 6?",["54","56","49"],0],["Сколько будет 4 × 7?",["21","28","32"],1]]},
 {id:3,title:"Части речи",subject:"Русский язык",category:"russian",grade:2,quarter:"1 четверть",questions:8,icon:"✍️",cover:"russian",desc:"Научись различать имя существительное, глагол и прилагательное.",items:[["На какой вопрос отвечает имя существительное?",["Что делать?","Кто? Что?","Какой?"],1],["Выбери глагол.",["Красивый","Бежать","Книга"],1],["Какое слово обозначает признак предмета?",["Синий","Стол","Играть"],0]]},
 {id:4,title:"Любимые сказки",subject:"Литературное чтение",category:"reading",grade:1,quarter:"Чтение",questions:7,icon:"📖",cover:"reading",desc:"Вспомни героев известных сказок и проверь внимательность.",items:[["Кто потерял хрустальную туфельку?",["Белоснежка","Золушка","Красная Шапочка"],1],["Кто жил в теремке?",["Звери","Роботы","Пираты"],0]]},
 {id:5,title:"Природные явления",subject:"Окружающий мир",category:"world",grade:3,quarter:"3 четверть",questions:10,icon:"🌦️",cover:"world",desc:"Облака, осадки, ветер и времена года — проверь свои знания.",items:[["Как называется движение воздуха?",["Туман","Ветер","Роса"],1],["Что выпадает из облаков зимой?",["Снег","Песок","Листья"],0]]},
 {id:6,title:"Сложение и вычитание",subject:"Математика",category:"math",grade:1,quarter:"Повторение",questions:10,icon:"➕",cover:"math",desc:"Решай примеры и тренируй математические навыки.",items:[["Сколько будет 8 + 5?",["12","13","14"],1],["Сколько будет 15 − 7?",["7","8","9"],1]]}
];
const $=s=>document.querySelector(s); const $$=s=>[...document.querySelectorAll(s)];
let grade="all",category="all",page="home",currentTest=null,qIndex=0,answers={},authMode="login";
let history=JSON.parse(localStorage.getItem("studyResults")||"[]");
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
function renderTests(){
 const query=$("#searchInput").value.trim().toLowerCase();
 const list=tests.filter(t=>(grade==="all"||String(t.grade)===grade)&&(category==="all"||t.category===category)&&(`${t.title} ${t.subject} ${t.desc}`.toLowerCase().includes(query)));
 $("#testGrid").innerHTML=list.length?list.map(t=>`<article class="test-card"><div class="test-cover cover-${t.cover}"><span class="cover-icon">${t.icon}</span><span class="cover-tag">${t.grade} класс</span></div><div class="test-body"><h3>${t.title}</h3><p>${t.desc}</p><div class="test-meta"><span>◷ ${t.quarter}</span><span>▤ ${t.questions} заданий</span></div><div class="test-footer"><strong>${t.subject}</strong><button class="start-test" data-test="${t.id}">Пройти тест →</button></div></div></article>`).join(""):`<div class="empty-state">По вашему запросу ничего не найдено. Попробуйте изменить фильтры.</div>`;
 $$("#testGrid [data-test]").forEach(b=>b.addEventListener("click",()=>startTest(Number(b.dataset.test))));
}
function navigate(next){page=next;$$(".side-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("#sidebar").classList.remove("show");
 const titles={home:"Популярные тесты",tests:"Все тесты",surveys:"Опросы",quizzes:"Квизы",crosswords:"Кроссворды",dialogues:"Диалоги",lessons:"Уроки",results:"Мои результаты",rating:"Рейтинг"};
 $("#sectionTitle").textContent=titles[next]||"Популярные тесты";
 $("#hero").style.display=next==="home"?"flex":"none";$(".stats-grid").style.display=next==="home"?"grid":"none";$(".bottom-banner").style.display=next==="home"?"flex":"none";
 if(["tests","home"].includes(next)){renderTests();$("#catalogSection").scrollIntoView({behavior:"smooth",block:"start"});return}
 if(next==="results"){const rows=history.map((r,i)=>`<article class="test-card"><div class="test-body"><h3>${r.title}</h3><p>${r.date}</p><div class="test-footer"><strong>${r.score}% правильных ответов</strong><span>${r.points} баллов</span></div></div></article>`).join("");$("#testGrid").innerHTML=rows||'<div class="empty-state">Вы ещё не проходили тесты. Выберите задание в каталоге!</div>'}
 else if(next==="rating"){$("#testGrid").innerHTML='<div class="empty-state">⭐ Рейтинг появится после подключения аккаунтов и общей базы результатов.</div>'}
 else {const names={surveys:"Опросы",quizzes:"Квизы",crosswords:"Кроссворды",dialogues:"Диалоги",lessons:"Уроки"};$("#testGrid").innerHTML=`<div class="empty-state">Раздел «${names[next]}» подготовлен для разработки. На следующем этапе добавим создание и прохождение заданий этого типа.</div>`}
 $("#catalogSection").scrollIntoView({behavior:"smooth",block:"start"});
}
function startTest(id){currentTest=tests.find(t=>t.id===id);qIndex=0;answers={};$("#testModal").classList.add("open");renderQuestion()}
function renderQuestion(){
 const items=currentTest.items;
 if(qIndex>=items.length){finishTest();return}
 const [question,options]=items[qIndex];
 $("#testContent").innerHTML=`<div class="quiz-kicker">${currentTest.subject.toUpperCase()} · ${currentTest.grade} КЛАСС</div><h2 class="quiz-title">${currentTest.title}</h2><div class="quiz-progress"><span style="width:${(qIndex/items.length)*100}%"></span></div><div class="muted">Вопрос ${qIndex+1} из ${items.length}</div><div class="question">${question}</div>${options.map((o,i)=>`<label class="answer-option ${answers[qIndex]===i?"selected":""}"><input type="radio" name="answer" value="${i}" ${answers[qIndex]===i?"checked":""}>${o}</label>`).join("")}<div class="quiz-actions"><button class="text-btn" id="quitQuiz">Выйти</button><button class="primary-btn" id="nextQuestion">${qIndex===items.length-1?"Завершить":"Далее →"}</button></div>`;
 $$("#testContent .answer-option").forEach(label=>label.addEventListener("click",()=>{answers[qIndex]=Number(label.querySelector("input").value);$$("#testContent .answer-option").forEach(x=>x.classList.remove("selected"));label.classList.add("selected")}));
 $("#nextQuestion").addEventListener("click",()=>{if(answers[qIndex]===undefined){toast("Выбери один из вариантов ответа");return}qIndex++;renderQuestion()});
 $("#quitQuiz").addEventListener("click",()=>$("#testModal").classList.remove("open"));
}
function finishTest(){const items=currentTest.items;let correct=items.reduce((n,item,i)=>n+(answers[i]===item[2]?1:0),0);const score=Math.round(correct/items.length*100);const result={title:currentTest.title,score,points:correct*10,date:new Date().toLocaleDateString("ru-RU")};history.unshift(result);localStorage.setItem("studyResults",JSON.stringify(history));$("#testContent").innerHTML=`<div class="quiz-kicker">ТЕСТ ЗАВЕРШЁН</div><h2 class="quiz-title" style="text-align:center">Отличная работа!</h2><div class="result-score">${score}%</div><p class="result-note">Правильных ответов: ${correct} из ${items.length}.<br>Ты заработал(а) ${correct*10} баллов. Результат сохранён на этом устройстве.</p><button class="primary-btn full" id="finishClose">Вернуться к заданиям</button>`;$("#finishClose").addEventListener("click",()=>$("#testModal").classList.remove("open"))}
function openAuth(mode){authMode=mode;$("#authTitle").textContent=mode==="login"?"Вход в аккаунт":"Создать аккаунт";$("#authSubtitle").textContent=mode==="login"?"Продолжай учиться и сохраняй результаты":"Регистрация без подтверждения почты (демо-режим)";$("#authSubmit").textContent=mode==="login"?"Войти":"Зарегистрироваться";$("#authSwitch").innerHTML=mode==="login"?'Нет аккаунта? <button id="switchAuth">Зарегистрироваться</button>':'Уже есть аккаунт? <button id="switchAuth">Войти</button>';$("#authModal").classList.add("open");$("#switchAuth").addEventListener("click",()=>openAuth(authMode==="login"?"register":"login"))}
$$(".side-link").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$$("[data-page='home']").forEach(b=>b.addEventListener("click",()=>navigate("home")));
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
$("#searchInput").addEventListener("input",renderTests);
$$("[data-grade]").forEach(b=>b.addEventListener("click",()=>{grade=b.dataset.grade;$$("[data-grade]").forEach(x=>x.classList.toggle("active",x===b));renderTests()}));
$$("[data-category]").forEach(b=>b.addEventListener("click",()=>{category=b.dataset.category;$$("[data-category]").forEach(x=>x.classList.toggle("active",x===b));renderTests()}));
$("#openAuth").addEventListener("click",()=>openAuth("login"));$("#openRegister").addEventListener("click",()=>openAuth("register"));
$("#authForm").addEventListener("submit",e=>{e.preventDefault();toast(authMode==="login"?"Демо: авторизация будет подключена через Supabase":"Демо: форма готова, подключим регистрацию через Supabase");$("#authModal").classList.remove("open")});
$("#mobileMenu").addEventListener("click",()=>$("#sidebar").classList.toggle("show"));
$$("[data-close]").forEach(b=>b.addEventListener("click",()=>b.closest(".modal").classList.remove("open")));
$$(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)m.classList.remove("open")}));
renderTests();

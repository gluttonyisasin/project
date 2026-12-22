
const db = supabase.createClient(
  'https://ilzshvknpwbihcmwprom.supabase.co',
  'sb_publishable_2pPhoOoVZSeF7jLG7E7y0A_eHIGtMuc'
);

const $ = id => document.getElementById(id);

const data = () => ({
  email: $('email').value.trim(),
  password: $('password').value
});

// Загрузка вопросов
async function load() {
  const { data, error } = await db
    .from('quiz_questions')
    .select('*');

  if (error) {
    $('message').textContent = error.message;
    return;
  }

  $('list').replaceChildren(
    ...data.map(q => {
      const li = document.createElement('li');
      li.textContent = q.question;
      return li;
    })
  );
}

// Регистрация
$('signup').onclick = async () => {
  const { error } = await db.auth.signUp(data());

  $('message').textContent = error
    ? error.message
    : 'Регистрация выполнена. Проверьте почту.';
};

// Вход
$('login').onclick = async () => {
  const { error } = await db.auth.signInWithPassword(data());

  $('message').textContent = error
    ? error.message
    : 'Вы успешно вошли!';

  if (!error) {
    await load();
  }
};

// Проверка существующей сессии
db.auth.getSession().then(({ data, error }) => {
  if (error) {
    $('message').textContent = error.message;
    return;
  }

  if (data.session) {
    load();
  }
});

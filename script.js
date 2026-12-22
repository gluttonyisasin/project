const db = supabase.createClient('https://ilzshvknpwbihcmwprom.supabase.co', 'sb_publishable_2pPhoOoVZSeF7jLG7E7y0A_eHIGtMuc');
const $ = id => document.getElementById(id);
const data = () => ({ email: $('email').value, password: $('password').value });

async function load() {
  const res = await db.from('quiz_questions').select('*');
  if (res.error) return $('message').textContent = res.error.message;
  $('list').replaceChildren(...res.data.map(q => {
    const li = document.createElement('li');
    li.textContent = q.question;
    return li;
  }));
}

$('signup').onclick = async () => {
  const { error } = await db.auth.signUp(data());
  $('message').textContent = error ? error.message : 'Проверьте почту';
};

$('login').onclick = async () => {
  const { error } = await db.auth.signInWithPassword(data());
  $('message').textContent = error ? error.message : 'Вы вошли';
  if (!error) load();
};
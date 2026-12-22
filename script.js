
$('signup').onclick = async () => {
  const email = $('email').value.trim();
  const password = $('password').value;

  if (!email || password.length < 6) {
    $('message').textContent =
      'Введите email и пароль (минимум 6 символов)';
    return;
  }

  $('signup').disabled = true;

  try {
    const { data: result, error } = await db.auth.signUp({
      email,
      password
    });

    if (error) {
      $('message').textContent = error.message;
      return;
    }

    if (result.session) {
      $('message').textContent =
        'Регистрация успешна! Добро пожаловать!';
      await load();
    } else {
      $('message').textContent =
        'Аккаунт создан. Войдите в систему.';
    }
  } finally {
    $('signup').disabled = false;
  }
};

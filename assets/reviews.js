const form = document.querySelector('#review-form');
const status = document.querySelector('#review-status');
const feed = document.querySelector('#review-list');
const feedStatus = document.querySelector('#feed-status');
const send = form.querySelector('button[type=submit]');
const endpoint = window.TYVA_REVIEWS_URL;
let lastAttempt;

async function requestReviews(fields) {
  const response = await fetch(endpoint, {
    method: fields ? 'POST' : 'GET',
    body: fields,
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Невозможно связаться с сервисом отзывов.');
  const data = await response.json();
  if (!data.ok) throw new Error(data.error || 'Сервис отзывов временно недоступен.');
  return data;
}

function makeReview(review) {
  const item = document.createElement('li');
  const heading = document.createElement('div');
  heading.className = 'review-heading';
  const name = document.createElement('strong');
  name.textContent = review.name;
  const score = document.createElement('span');
  score.className = 'review-score';
  score.textContent = `★ ${review.rating} из 5`;
  heading.append(name, score);

  const comment = document.createElement('p');
  comment.textContent = review.text;
  const date = document.createElement('time');
  date.dateTime = review.date;
  date.textContent = new Intl.DateTimeFormat('ru', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Krasnoyarsk'
  }).format(new Date(review.date));
  item.append(heading, comment, date);
  return item;
}

async function loadReviews() {
  try {
    const {reviews} = await requestReviews();
    feed.replaceChildren(...reviews.map(makeReview));
    feedStatus.textContent = reviews.length ? '' : 'Здесь пока нет отзывов. Вы можете оставить первый.';
  } catch {
    feedStatus.textContent = feed.children.length
      ? 'Не удалось обновить список отзывов.'
      : 'Не удалось загрузить отзывы. Обновите страницу, чтобы повторить.';
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (send.disabled) return;
  const fields = new URLSearchParams(new FormData(form));

  for (const key of ['name', 'text']) fields.set(key, fields.get(key).trim());
  if (!fields.get('name') || fields.get('text').length < 5) {
    status.textContent = 'Укажите имя и напишите отзыв длиной от 5 символов.';
    return;
  }

  const input = fields.toString();
  if (lastAttempt?.input !== input) lastAttempt = {input, id: crypto.randomUUID()};
  fields.set('id', lastAttempt.id);
  send.disabled = true;
  status.textContent = 'Сохраняем отзыв…';

  try {
    const {review} = await requestReviews(fields);
    form.reset();
    lastAttempt = undefined;
    feed.prepend(makeReview(review));
    status.textContent = 'Спасибо! Ваш отзыв сохранён.';
    await loadReviews();
  } catch (error) {
    status.textContent = error.name === 'TimeoutError' || error instanceof TypeError || error instanceof SyntaxError
      ? 'Не удалось получить ответ. Текст сохранён в форме. Попробуйте ещё раз.'
      : error.message;
  } finally {
    send.disabled = false;
  }
});

if (endpoint) {
  send.disabled = false;
  loadReviews();
} else {
  feedStatus.textContent = 'Сервис отзывов ещё не подключён.';
  status.textContent = 'Отправка отзывов пока недоступна.';
}

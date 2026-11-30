const REVIEW_TAB = 'Отзывы';
const COLUMNS = ['ID запроса', 'Дата', 'Имя', 'Оценка', 'Отзыв'];

function setup() {
  const properties = PropertiesService.getScriptProperties();
  let id = properties.getProperty('REVIEWS_FILE_ID');
  if (!id) {
    const file = Sheets.Spreadsheets.create({
      properties: {title: 'Моя Тыва — отзывы сайта', timeZone: 'Asia/Krasnoyarsk'},
      sheets: [{properties: {title: REVIEW_TAB, gridProperties: {frozenRowCount: 1}}}]
    });
    id = file.spreadsheetId;
    properties.setProperty('REVIEWS_FILE_ID', id);
  }

  Sheets.Spreadsheets.Values.update({values: [COLUMNS]}, id, REVIEW_TAB + '!A1:E1', {valueInputOption: 'RAW'});
  console.log('https://docs.google.com/spreadsheets/d/' + id + '/edit');
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function fileId_() {
  const id = PropertiesService.getScriptProperties().getProperty('REVIEWS_FILE_ID');
  if (!id) throw new Error('Run setup before deployment');
  return id;
}

function rows_(id) {
  return Sheets.Spreadsheets.Values.get(id, REVIEW_TAB + '!A2:E').values || [];
}

function review_(row) {
  const [id, date, name, rating, text] = row;
  return {id, date, name, rating: Number(rating), text};
}

function listReviews_() {
  try {
    const reviews = rows_(fileId_()).filter(row => row.length === 5).slice(-50).reverse().map(review_);
    return {ok: true, reviews};
  } catch (error) {
    console.error(error);
    return {ok: false, error: 'Не удалось загрузить отзывы.'};
  }
}

function saveReview_(form) {
  const id = String(form.id || '');
  const name = String(form.name || '').trim();
  const text = String(form.text || '').trim();
  const rating = Number(form.rating);
  if (form.website || !/^[a-zA-Z0-9-]{16,64}$/.test(id) ||
      !name || name.length > 60 || text.length < 5 || text.length > 600 ||
      !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {ok: false, error: 'Проверьте имя, оценку и текст отзыва.'};
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);
    const fileId = fileId_();
    const existing = rows_(fileId).find(row => row[0] === id && row.length === 5);
    if (existing) return {ok: true, review: review_(existing)};

    const row = [id, new Date().toISOString(), name, rating, text];
    Sheets.Spreadsheets.Values.append({values: [row]}, fileId, REVIEW_TAB + '!A:E', {
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS'
    });
    return {ok: true, review: review_(row)};
  } catch (error) {
    console.error(error);
    return {ok: false, error: 'Не удалось сохранить отзыв. Попробуйте ещё раз.'};
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function doGet(request) {
  const {origin, channel, bridge, view} = request && request.parameter || {};
  if (view === 'reviews') return HtmlService.createHtmlOutputFromFile('Standalone').setTitle('Отзывы — Моя Тыва');
  if (bridge !== '1') return json_(listReviews_());

  const local = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?$/.test(origin || '');
  if ((!local && origin !== 'https://trscv6wkth-lab.github.io') || !/^[a-f0-9-]{36}$/.test(channel || '')) {
    return HtmlService.createHtmlOutput('Неизвестный адрес сайта.');
  }

  const page = HtmlService.createTemplateFromFile('Bridge');
  page.origin = origin;
  page.channel = channel;
  return page.evaluate().setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(request) {
  return json_(saveReview_(request && request.parameter || {}));
}

function reviewRequest(action, fields) {
  if (action === 'list') return listReviews_();
  if (action === 'save') return saveReview_(fields || {});
  return {ok: false, error: 'Неизвестная операция.'};
}

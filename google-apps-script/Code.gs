const COLUMNS = ['ID запроса', 'Дата', 'Имя', 'Оценка', 'Отзыв'];
const REVIEW_TAB = 'Отзывы';

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('SPREADSHEET_ID is missing');
  const tab = SpreadsheetApp.openById(id).getSheetByName(REVIEW_TAB);
  if (!tab) throw new Error('Run setup before deployment');
  return tab;
}

function setup() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Add SPREADSHEET_ID in project settings');
  const file = SpreadsheetApp.openById(id);
  const tab = file.getSheetByName(REVIEW_TAB) || file.insertSheet(REVIEW_TAB);
  if (tab.getLastRow() === 0) {
    tab.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);
    tab.setFrozenRows(1);
  }
}

function review_(row) {
  return {
    id: String(row[0]),
    date: new Date(row[1]).toISOString(),
    name: String(row[2]),
    rating: Number(row[3]),
    text: String(row[4])
  };
}

function doGet() {
  try {
    const tab = sheet_();
    const count = Math.min(Math.max(tab.getLastRow() - 1, 0), 50);
    const rows = count ? tab.getRange(tab.getLastRow() - count + 1, 1, count, COLUMNS.length).getValues() : [];
    return json_({ok: true, reviews: rows.filter(row => row[0] && row[1]).reverse().map(review_)});
  } catch (error) {
    console.error(error);
    return json_({ok: false, error: 'Не удалось загрузить отзывы.'});
  }
}

function doPost(request) {
  const form = request && request.parameter || {};
  const id = String(form.id || '');
  const name = String(form.name || '').trim();
  const text = String(form.text || '').trim();
  const rating = Number(form.rating);
  if (form.website || !/^[a-zA-Z0-9-]{16,64}$/.test(id) ||
      !name || name.length > 60 || text.length < 5 || text.length > 600 ||
      !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return json_({ok: false, error: 'Проверьте имя, оценку и текст отзыва.'});
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);
    const tab = sheet_();
    const count = tab.getLastRow() - 1;
    const existing = count > 0 && tab.getRange(2, 1, count, 1)
      .createTextFinder(id).matchEntireCell(true).matchCase(true).findNext();
    if (existing) {
      return json_({ok: true, review: review_(tab.getRange(existing.getRow(), 1, 1, COLUMNS.length).getValues()[0])});
    }
    const date = new Date();
    // Prefix user text so the spreadsheet treats it as literal text, including leading "=".
    tab.appendRow([id, date, "'" + name, rating, "'" + text]);
    SpreadsheetApp.flush();
    return json_({ok: true, review: review_([id, date, name, rating, text])});
  } catch (error) {
    console.error(error);
    return json_({ok: false, error: 'Не удалось сохранить отзыв. Попробуйте ещё раз.'});
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

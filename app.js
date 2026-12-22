// Вариант 4. Расписание автобусов.
// У рейса: номер, тип автобуса, пункт назначения, время отправления и прибытия.
// Условие: вывести рейсы, которыми можно приехать в пункт назначения
// раньше заданного времени.

const STORAGE_KEY = 'dyshekov.avtobusy';

const demoTrips = [
  ['101', 'ПАЗ-3204',            'Невинномысск',     '06:10', '07:25'],
  ['214', 'Mercedes-Benz Sprinter', 'Ставрополь',    '06:40', '09:30'],
  ['305', 'ЛиАЗ-5250',           'Пятигорск',        '07:00', '09:50'],
  ['216', 'Yutong ZK6122',       'Ставрополь',       '08:15', '11:20'],
  ['118', 'Ford Transit',        'Карачаевск',       '08:30', '09:40'],
  ['420', 'MAN Lion’s Coach',    'Краснодар',        '09:00', '15:10'],
  ['307', 'ПАЗ-3204',            'Пятигорск',        '11:45', '14:40'],
  ['120', 'Ford Transit',        'Карачаевск',       '13:20', '14:30'],
  ['218', 'Yutong ZK6122',       'Ставрополь',       '14:00', '17:05'],
  ['103', 'ПАЗ-3204',            'Невинномысск',     '16:30', '17:45'],
  ['501', 'Neoplan Tourliner',   'Ростов-на-Дону',   '21:30', '05:40']
];

let trips = [];
let editing = null;

const find = selector => document.querySelector(selector);
const citySelect = find('#city');
const beforeInput = find('#before');
const sortSelect = find('#sort');
const searchInput = find('#search');
const dialog = find('#window');
const form = find('#form');

/* ---------- Сохранение ---------- */
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));

function loadDemo() {
  trips = demoTrips.map(([no, bus, city, depart, arrive]) => ({ no, bus, city, depart, arrive }));
  save();
}

/* ---------- Работа со временем ---------- */
// '08:30' превращаем в 510 минут, так время легко сравнивать и вычитать
function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// Автобус может приехать уже на следующий день
const arrivesNextDay = trip => toMinutes(trip.arrive) <= toMinutes(trip.depart);

const arrivalMinutes = trip => toMinutes(trip.arrive) + (arrivesNextDay(trip) ? 24 * 60 : 0);

const wayMinutes = trip => arrivalMinutes(trip) - toMinutes(trip.depart);

function wayText(trip) {
  const total = wayMinutes(trip);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h && `${h} ч`, m && `${m} мин`].filter(Boolean).join(' ');
}

/* ---------- Условие варианта ---------- */
function isSuitable(trip) {
  const cityOk = !citySelect.value || trip.city === citySelect.value;
  const timeOk = !beforeInput.value || arrivalMinutes(trip) < toMinutes(beforeInput.value);
  return cityOk && timeOk;
}

const sorters = {
  depart: (a, b) => toMinutes(a.depart) - toMinutes(b.depart),
  arrive: (a, b) => arrivalMinutes(a) - arrivalMinutes(b),
  way: (a, b) => wayMinutes(a) - wayMinutes(b)
};

/* ---------- Экран ---------- */
function fillCities() {
  const old = citySelect.value;
  const cities = [...new Set(trips.map(t => t.city))].sort((a, b) => a.localeCompare(b, 'ru'));
  citySelect.replaceChildren(new Option('любой', ''), ...cities.map(c => new Option(c, c)));
  citySelect.value = cities.includes(old) ? old : '';
  find('#buses').replaceChildren(...[...new Set(trips.map(t => t.bus))].map(b => new Option(b)));
}

function create(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function button(text, action, className) {
  const element = create('button', text, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function drawTrip(trip) {
  const li = create('li');

  const head = create('div', '', 'head');
  head.append(create('span', trip.no, 'plate'), create('strong', trip.city));

  const road = create('div', '', 'road');
  road.append(create('time', trip.depart), create('div', wayText(trip)), create('time', trip.arrive));
  li.append(head, road);

  if (arrivesNextDay(trip)) li.append(create('p', 'приедет на следующий день', 'next'));

  const actions = create('span');
  actions.append(
    button('Изменить', () => openWindow(trip)),
    button('Удалить', () => removeTrip(trip), 'off')
  );
  const under = create('div', '', 'under');
  under.append(create('span', trip.bus), actions);
  li.append(under);
  return li;
}

function draw() {
  const text = searchInput.value.trim().toLowerCase();
  const list = trips
    .filter(isSuitable)
    .filter(t => `${t.no} ${t.bus} ${t.city}`.toLowerCase().includes(text))
    .sort(sorters[sortSelect.value]);

  const filtered = citySelect.value || beforeInput.value;
  find('#count').textContent = filtered ? `Подходит: ${list.length}` : `Рейсов: ${list.length}`;
  find('#clear').hidden = !filtered;
  find('#beforeText').textContent = beforeInput.value || 'любого времени';

  let message = 'К этому времени не успеть. Выберите время позже или другой город.';
  if (text) message = 'По этому запросу рейсов нет. Проверьте номер или название.';
  if (!trips.length) message = 'Расписание пустое. Добавьте первый рейс.';
  const empty = create('li', message, 'nobody');
  find('#trips').replaceChildren(...(list.length ? list.map(drawTrip) : [empty]));
}

/* ---------- Добавление, изменение, удаление ---------- */
function openWindow(trip) {
  editing = trip;
  form.reset();
  find('#title').textContent = trip ? `Рейс ${trip.no}` : 'Новый рейс';
  if (trip) for (const key in trip) form.elements[key].value = trip[key];
  dialog.showModal();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const trip = {};
  for (const key of ['no', 'bus', 'city', 'depart', 'arrive']) trip[key] = form.elements[key].value.trim();

  if (editing) trips[trips.indexOf(editing)] = trip;
  else trips.push(trip);

  save();
  dialog.close();
  fillCities();
  draw();
});

function removeTrip(trip) {
  if (!confirm(`Удалить рейс ${trip.no}, ${trip.city}, ${trip.depart}?`)) return;
  trips = trips.filter(t => t !== trip);
  save();
  fillCities();
  draw();
}

/* ---------- События ---------- */
citySelect.addEventListener('change', draw);
beforeInput.addEventListener('input', draw);
beforeInput.addEventListener('click', () => {
  // На компьютере сразу открываем часы, на телефоне они откроются сами
  try { beforeInput.showPicker(); } catch { /* старый браузер, время можно набрать */ }
});
sortSelect.addEventListener('change', draw);
searchInput.addEventListener('input', draw);
find('#add').addEventListener('click', () => openWindow(null));
find('#cancel').addEventListener('click', () => dialog.close());
find('#clear').addEventListener('click', () => {
  citySelect.value = '';
  beforeInput.value = '';
  draw();
});
find('#demo').addEventListener('click', () => {
  if (!confirm('Вернуть расписание из примера? Ваши изменения сотрутся.')) return;
  loadDemo();
  fillCities();
  draw();
});

/* ---------- Запуск ---------- */
const saved = localStorage.getItem(STORAGE_KEY);
if (saved) trips = JSON.parse(saved);
else loadDemo();
fillCities();
draw();
navigator.serviceWorker?.register('sw.js');

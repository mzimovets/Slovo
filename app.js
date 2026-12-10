import { PageFold } from './curl.js?v=4';
import { mountLibraryToolbar, mountShelfControls, mountReadingDrawer } from './assets/hero-ui.js?v=4';

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const sheetTitle = document.querySelector('#sheet-title');
const sheetContent = document.querySelector('#sheet-content');
const toast = document.querySelector('#toast');
const SVG = {
  brand:'<path d="M12 8c-3-2-6-2-9-1v12c3-1 6-1 9 1 3-2 6-2 9-1V7c-3-1-6-1-9 1v12M12 2v3M5 3l2 2m12-2-2 2"/>',
  library:'<path d="M4 5h4v15H4zM10 5h4v15h-4zM17 6l3-1 4 14-4 1z"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  chart:'<path d="M4 20h16M6 16v-4m6 4V8m6 8V4"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.8"/><path d="m15 15 4 4"/>',
  grid:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  left:'<path d="m14 6-6 6 6 6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  arrow:'<path d="M4 12h15m-6-5 5 5-5 5"/>',
  back:'<path d="M20 12H5m6-5-5 5 5 5"/>',
  book:'<path d="M12 7c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1v13"/>',
  feather:'<path d="M4 20c4-5 7-7 12-10M8 16c-1-4 1-8 5-10 3-2 6-2 7-2 0 2-1 5-4 8-2 2-4 4-8 4Z"/>',
  sparkle:'<path d="M12 2 14 9l8 3-8 2-2 8-2-8-8-2 8-3 2-7Z"/>',
  leaf:'<path d="M4 19c4-4 9-5 13-9M7 16c-4-4 1-10 13-10 0 8-5 13-13 10Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  bookmark:'<path d="M6 4h12v16l-6-4-6 4Z"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  cross:'<path d="M12 3v18M6 9h12"/>',
  flame:'<path d="M12 2c1 5-2 7-2 10 0 1 1 2 2 2 2-1 3-2 4-5 5 6 2 12-4 12-5 0-8-5-5-9 1-2 4-4 5-10Z"/>'
};
const SECTIONS = [
  ['Пятикнижие','book'],['Исторические книги','library'],['Поэтические и учительные','leaf'],
  ['Пророческие книги','flame'],['Евангелия','cross'],['Деяния апостолов','sparkle'],
  ['Соборные послания','feather'],['Послания Павла','feather'],['Откровение','sun']
];
const SHOWCASE = ['Gen','Exod','Lev','Num','Deut','Josh','Ps','Prov','John','Matt','Mark','Luke','Acts','Rom','Rev'];
const SUGGESTION = {b:'John',c:1,intro:true};
const compact = matchMedia('(max-width: 720px)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const standalone = matchMedia('(display-mode: standalone)');
const installButton = document.querySelector('.install');
const ru = new Intl.NumberFormat('ru');
const date = new Intl.DateTimeFormat('ru', {day:'numeric', month:'long'});
const defaults = {history:[], last:{}, read:{}, marks:{}, paused:{}, tone:'paper', size:21, curl:true};
const stateKey = 'slovo-reader-v1';
let state;
try { state = {...defaults, ...JSON.parse(localStorage.getItem(stateKey) || '{}')}; }
catch { state = {...defaults}; }
let catalog = [], byId = new Map(), totalChapters = 0, totalVerses = 0;
let routeToken = 0, reader = null, chapterTurn = null, offlineBusy = false, installEvent = null, dialogOrigin = null;
let shelf = null, toolbar = null;
let drawerView = null;
const readingDrawer = mountReadingDrawer(document.querySelector('#reading-drawer'));
const library = {filter:'all', mode:'shelf', index:0, query:''};
const dataCache = new Map();
function applyTone() {
  document.documentElement.dataset.tone = state.tone;
  document.querySelector('meta[name="theme-color"]').content = state.tone === 'night' ? '#201b19' : state.tone === 'white' ? '#f4f3ef' : '#f8f4eb';
}
applyTone();

function save() {
  try { localStorage.setItem(stateKey, JSON.stringify(state)); }
  catch { announce('Браузер не смог сохранить изменения на устройстве.'); }
}
function escape(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[name] || SVG.book}</svg>`;
}
function iconButton(name, action, label, extras = '') {
  return `<button class="icon-btn" type="button" data-action="${action}" aria-label="${label}" title="${label}" ${extras}>${icon(name)}</button>`;
}
function bindIcons() {
  document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
}
function data(name) {
  if (!dataCache.has(name)) {
    const pending = fetch(`./data/${name}.json${name === 'catalog' ? '?v=4' : ''}`).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }).catch(error => {
      dataCache.delete(name);
      throw error;
    });
    dataCache.set(name, pending);
  }
  return dataCache.get(name);
}
function announce(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => toast.classList.remove('visible'), 3200);
}
function ref({b,c,v,intro}, includeVerse = true) {
  if (intro) return `#read/${b}/about`;
  return `#read/${b}/${c}${includeVerse && v != null ? '/' + v : ''}`;
}
function chapterLabel(c) {
  return c === 0 ? 'Вступление' : `Глава ${c}`;
}
function verseLabel(c, v) {
  return c === 0 ? `Вступление · стих ${v}` : `Глава ${c} · стих ${v}`;
}
function lastOf(b) {
  return state.last[b] || state.history.find(entry => entry.b === b) || {b,c:byId.get(b).start,intro:true};
}
function readingLabel(entry) {
  if (entry.intro) return 'О книге';
  return entry.v == null ? chapterLabel(entry.c) : verseLabel(entry.c,entry.v);
}
function foot() {
  return '<footer class="site-foot"><span>Слово · Библия с толкованиями</span><button data-action="sources">Об издании и настройках</button></footer>';
}
function setNav(name) {
  document.querySelectorAll('[data-nav]').forEach(a => {
    if (a.dataset.nav === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
function stats() {
  let verses = 0, complete = 0;
  for (const [key, values] of Object.entries(state.read)) {
    const [id, ch] = key.split(':');
    const book = byId.get(id);
    const count = book?.chapters[Number(ch) - book.start];
    if (!count) continue;
    verses += Math.min(count, values.length);
    if (values.length >= count) complete++;
  }
  return {verses,complete};
}
function titleWordWidth(title) {
  const longestWord = Math.max(...title.split(/\s+/).map(word => word.length));
  return Math.max(6, longestWord * .69);
}
function cover(book, lazy = false) {
  const testament = book.series === 4 ? 'Евангелие' : book.series < 4 ? 'Ветхий Завет' : 'Новый Завет';
  const label = book.title.replace(/^Евангелие от /, 'От ');
  return `<span class="cover" style="--title-word:${titleWordWidth(label)}"><img class="cover-art" src="./assets/${book.art}.webp" alt="" draggable="false" loading="${lazy ? 'lazy' : 'eager'}" decoding="async"><span class="cover-lettering"><small>${testament}</small><strong>${label}</strong><span class="cover-ornament" aria-hidden="true"></span></span></span>`;
}
function bookStyle(book) {
  const height = 238 + (book.index * 19) % 44;
  return `--leather:${book.binding};--height:${height}px`;
}
function spineTitle(book) {
  return book.title.replace(/^Евангелие от /,'От ').replace('Первая книга ','1 ').replace('Вторая книга ','2 ').replace('Третья книга ','3 ').replace('Четвёртая книга ','4 ').replace(/^Первое послание /,'1 ').replace(/^Второе послание /,'2 ').replace(/^Третье послание /,'3 ').replace('Послание ','').replace('Премудрость Иисуса, сына Сирахова','Сирах').replace('Откровение Иоанна Богослова','Откровение');
}
function shelfBook(book, lazy, trailing) {
  const style = `${bookStyle(book)};--trailing:${trailing}`;
  return `<a class="book" href="${ref(lastOf(book.id))}" style="${style}" data-book="${book.id}" aria-label="${book.title}" title="${book.title}"><span class="binding"><span class="spine spine--${book.index % 6} material-${book.index % 5}"><span class="rule"></span><span class="spine-glyph">${icon(SECTIONS[book.series][1])}</span><strong>${spineTitle(book)}</strong><span class="rule"></span></span>${cover(book,lazy)}</span></a>`;
}
function gridBook(book) {
  const card = `<a class="grid-book" style="--leather:${book.binding};--title-word:${titleWordWidth(book.title)}" href="${ref(lastOf(book.id))}"><span class="book-face">${cover(book,true)}</span><span>${book.title}</span></a>`;
  return library.filter === 'reading' ? `<div class="reading-card">${card}<button class="remove-reading" data-action="stop-reading" data-book="${book.id}" aria-label="Убрать из «Читаю»: ${escape(book.title)}">${icon('x')} Убрать</button></div>` : card;
}
function resume() {
  const latest = state.history.find(entry => !state.paused[entry.b] && byId.has(entry.b));
  const suggested = state.paused[SUGGESTION.b] ? catalog.find(book => !state.paused[book.id]) : null;
  const entry = latest || (suggested ? {b:suggested.id,c:suggested.start,intro:true} : null) || (state.paused[SUGGESTION.b] ? null : SUGGESTION);
  if (!entry) return `<article class="resume-card"><h2>Выберите книгу на полке</h2></article>`;
  return `<article class="resume-card"><div><div class="eyebrow">${icon(latest ? 'clock' : 'book')}${latest ? 'Продолжить чтение' : 'Начать чтение'}</div><h2>${byId.get(entry.b).title}</h2><p>${readingLabel(entry)}</p></div><a class="solid" href="${ref(entry)}">${latest ? 'Продолжить' : 'Открыть'} ${icon('arrow')}</a></article>`;
}
function progressPreview() {
  const {complete} = stats();
  return `<a class="progress-card" href="#progress"><div class="eyebrow"><span>${icon('chart')} Мой прогресс</span>${icon('arrow')}</div><div class="metric"><strong>${ru.format(complete)}</strong><span>из ${ru.format(totalChapters)} глав прочитано</span></div><div class="track"><span style="width:${100 * complete / totalChapters}%"></span></div></a>`;
}
function normalize(text) {
  return text.toLowerCase().replace(/ё/g,'е').replace(/\./g,'').trim().replace(/\s+/g,' ');
}
function referenceQuery(query) {
  const match = query.trim().match(/^(.+?)\s*(\d+)(?:\s*[:.,]\s*(\d+))?$/);
  if (!match) return null;
  const name = normalize(match[1]);
  const book = catalog.find(item => [item.id,item.short,item.title,spineTitle(item)].some(label => normalize(label) === name));
  const ch = Number(match[2]);
  if (!book || !book.chapters[ch - book.start]) return null;
  return {b:book.id,c:ch,v:match[3] ? Number(match[3]) : undefined};
}
function libraryBooks() {
  const query = normalize(library.query);
  return catalog.filter(book => {
    const matches = library.filter === 'all' || (library.filter === 'old' && book.series < 4) ||
      (library.filter === 'new' && book.series >= 4) ||
      (library.filter === 'reading' && !state.paused[book.id] && (state.last[book.id] || state.history.some(entry => entry.b === book.id)));
    return matches && (!query || [book.title,book.short,spineTitle(book)].some(value => normalize(value).includes(query)));
  });
}
function fillLibrary() {
  const display = document.querySelector('#book-display');
  if (!display) return;
  closeShelf();
  toolbar.render(library);
  const entry = referenceQuery(library.query);
  if (entry) {
    display.innerHTML = `<div class="activity"><a class="activity-row" href="${ref(entry)}"><span><span class="tag">${icon('book')}</span><span><strong>${byId.get(entry.b).title}</strong><small>${entry.v ? verseLabel(entry.c,entry.v) : chapterLabel(entry.c)}</small></span></span>${icon('arrow')}</a></div>`;
    return;
  }
  const books = libraryBooks();
  if (!books.length) {
    display.innerHTML = `<div class="empty"><h2>${library.filter === 'reading' && !library.query ? 'Здесь будут открытые книги' : 'Книги не найдены'}</h2><p>${library.query ? 'Попробуйте название книги или ссылку, например Ин 3:16.' : 'Откройте любую книгу, чтобы начать чтение.'}</p></div>`;
    return;
  }
  if (compact.matches || matchMedia('(hover: none) and (pointer: coarse)').matches || library.mode === 'grid' || library.query || library.filter === 'reading') {
    const sections = library.query || library.filter === 'reading' ? [books] : SECTIONS.map((_,i) => books.filter(book => book.series === i)).filter(items => items.length);
    display.innerHTML = sections.map(items => `<section class="book-section">${sections.length > 1 ? `<h2>${SECTIONS[items[0].series][0]}</h2>` : ''}<div class="book-grid">${items.map(gridBook).join('')}</div></section>`).join('');
    return;
  }
  const all = library.filter === 'all' ? [...SHOWCASE.map(id => byId.get(id)),...books.filter(book => !SHOWCASE.includes(book.id))] : books;
  renderShelf(display,all);
}
function renderShelf(display, books) {
  const size = innerWidth > 1000 ? 15 : 12;
  const total = Math.ceil(books.length / size);
  const initial = Math.min(total - 1,Math.floor(library.index / size));
  const racks = Array.from({length:total},(_,page) => {
    const items = books.slice(page * size,(page + 1) * size);
    return `<div class="shelf-books" ${page === initial ? '' : 'inert'}>${items.map((book,index) => shelfBook(book,page !== initial,items.length - index - 1)).join('')}</div>`;
  });
  display.innerHTML = `<div class="shelf-stage"><div class="shelf-viewport">${racks.join('')}</div><div class="shelf-edge"></div><div class="shelf-caption"><div class="shelf-controls"></div></div></div>`;
  const viewport = display.querySelector('.shelf-viewport');
  const current = {
    viewport, size, count:books.length, total, page:initial, requested:null,
    controls:mountShelfControls(display.querySelector('.shelf-controls'), {
      icons:{left:icon('left'),right:icon('right')}, onSlide:slideShelf
    })
  };
  shelf = current;
  bindShelfPreview(current);
  viewport.scrollLeft = initial * viewport.clientWidth;
  updateShelfControls(current);
  viewport.addEventListener('scroll', () => {
    if (shelf !== current) return;
    const index = Math.max(0,Math.min(total-1,Math.round(viewport.scrollLeft / viewport.clientWidth)));
    if (index !== current.page) {
      current.preview?.removeAttribute('data-preview');
      current.preview = null;
      viewport.children[current.page].inert = true;
      viewport.children[index].inert = false;
      current.page = index;
      library.index = index * size;
      updateShelfControls(current);
    }
    clearTimeout(current.settle);
    current.settle = setTimeout(() => {
      current.requested = null;
      updateShelfControls(current);
    },140);
  },{passive:true});
}
function bindShelfPreview(current) {
  const {viewport} = current;
  function select(book) {
    if (current.preview === book) return;
    current.preview?.removeAttribute('data-preview');
    current.preview = book;
    book?.setAttribute('data-preview','');
  }
  function overCover(event) {
    const cover = current.preview?.querySelector('.cover').getBoundingClientRect();
    return cover && event.clientX >= cover.left && event.clientX <= cover.right &&
      event.clientY >= cover.top && event.clientY <= cover.bottom;
  }
  viewport.addEventListener('pointermove',event => {
    if (event.pointerType === 'touch') return;
    const book = event.target.closest('.shelf-books:not([inert]) .book');
    if (book || !overCover(event)) select(book);
  });
  viewport.addEventListener('pointerleave',() => select(null));
  viewport.addEventListener('click',event => {
    if (!event.target.closest('.book') && overCover(event)) current.preview.click();
  });
}
function closeShelf() {
  if (!shelf) return;
  clearTimeout(shelf.settle);
  shelf.controls.unmount();
  shelf = null;
}
function updateShelfControls({controls,page,size,count,total,requested}) {
  const start = page * size;
  const target = requested ?? page;
  const label = `${start + 1}–${Math.min(start + size,count)} из ${count}`;
  controls.render({first:target === 0,last:target === total - 1,label});
}
function slideShelf(direction) {
  if (!shelf) return;
  const {viewport,requested,page,total} = shelf;
  shelf.requested = Math.max(0,Math.min(total - 1,(requested ?? page) + direction));
  viewport.scrollTo({left:shelf.requested * viewport.clientWidth,behavior:reduceMotion.matches ? 'instant' : 'smooth'});
  updateShelfControls(shelf);
}
function showLibrary() {
  main.innerHTML = `<div class="wrap"><section class="hero"><h1>Библиотека</h1></section><div class="library-layout"><div class="library-tools"></div><div id="book-display"></div><div class="quick">${resume()}${progressPreview()}</div></div>${foot()}</div>`;
  toolbar = mountLibraryToolbar(main.querySelector('.library-tools'), {
    icons:{search:icon('search'),grid:icon('grid'),library:icon('library')},
    onFilter:filter => {
      library.filter = filter;
      library.index = 0;
      fillLibrary();
    },
    onGrid:() => {
      library.mode = library.mode === 'grid' ? 'shelf' : 'grid';
      fillLibrary();
    },
    onQuery:query => {
      library.query = query;
      library.index = 0;
      fillLibrary();
    },
    onOpenResult:() => document.querySelector('#book-display a')?.click()
  });
  fillLibrary();
}
function recordList(entries) {
  return entries.map(entry => `<a class="activity-row" href="${ref(entry)}"><span><span class="tag">${icon(entry.mark ? 'bookmark' : 'book')}</span><span><strong>${byId.get(entry.b).title}</strong><small>${readingLabel(entry)} · ${date.format(entry.t)}</small></span></span>${icon('arrow')}</a>`).join('');
}
function showRecent() {
  const list = state.history.filter(entry => byId.has(entry.b));
  const marks = Object.values(state.marks).filter(entry => byId.has(entry.b)).sort((a,b) => b.t - a.t).map(entry => ({...entry,mark:true}));
  main.innerHTML = `<div class="wrap"><section class="section-hero"><div class="eyebrow">${icon('clock')} Ваше чтение</div><h1>Недавнее</h1><p>Продолжайте с того стиха, на котором остановились.</p></section>${list.length ? `<section class="activity"><h2>Последние главы</h2>${recordList(list)}</section>` : '<div class="empty"><h2>История пока пуста</h2><p>Здесь появятся главы, которые вы открывали.</p><a class="solid" href="#library">К библиотеке</a></div>'}${marks.length ? `<section class="activity"><h2>Закладки</h2>${recordList(marks)}</section>` : ''}${foot()}</div>`;
}
function showProgress() {
  const {verses, complete} = stats();
  const books = catalog.map(book => {
    const count = book.chapters.filter((length,i) => (state.read[`${book.id}:${i+book.start}`]?.length || 0) >= length).length;
    return {book,count};
  }).filter(({book,count}) => count || state.history.some(entry => entry.b === book.id));
  main.innerHTML = `<div class="wrap"><section class="section-hero"><div class="eyebrow">${icon('chart')} Ваше чтение</div><h1>Прогресс</h1><p>Главы и стихи, которые вы прочитали на этом устройстве.</p></section><div class="progress-summary"><div class="progress-card"><p>Глав прочитано</p><strong>${ru.format(complete)}</strong><p>из ${ru.format(totalChapters)}</p></div><div class="progress-card"><p>Стихов прочитано</p><strong>${ru.format(verses)}</strong><p>из ${ru.format(totalVerses)}</p></div><div class="progress-card"><p>Пройдено</p><strong>${(100 * verses / totalVerses).toLocaleString('ru',{maximumFractionDigits:2})}%</strong></div></div>${books.length ? `<section class="activity"><h2>По книгам</h2>${books.map(({book,count})=>`<a class="activity-row" href="${ref(lastOf(book.id))}"><span><span class="tag">${icon('book')}</span><span><strong>${book.title}</strong><small>${count} из ${book.chapters.length} глав</small></span></span>${icon('arrow')}</a>`).join('')}</section>` : '<div class="empty"><h2>Вы ещё не отметили прочитанные страницы</h2><p>Листайте вперёд или отмечайте главу прочитанной, чтобы сохранить прогресс.</p><a href="#library" class="solid">К библиотеке</a></div>'}${foot()}</div>`;
}

function safeVerse([number,text,italics = []]) {
  let index = 0, html = '';
  for (const [from,size] of italics) {
    html += escape(text.slice(index,from)) + '<i>' + escape(text.slice(from,from + size)) + '</i>';
    index = from + size;
  }
  return html + escape(text.slice(index));
}
function verseNode(verse, book = reader.book, chapter = reader.chapter) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'verse';
  button.dataset.action = 'verse';
  button.dataset.verse = verse[0];
  const mark = Boolean(state.marks[`${book.id}:${chapter}:${verse[0]}`]);
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML = `<span class="verse-num">${verse[0]}</span><span class="verse-text">${safeVerse(verse)}</span>${mark ? `<span class="verse-mark">${icon('bookmark')}</span>` : ''}`;
  return button;
}
function pageShell(index, pagesTotal, book = reader.book, chapter = reader.chapter, folio = index + 1) {
  const page = document.createElement('article');
  page.className = 'paper';
  page.toggleAttribute('data-first-page',index === 0);
  page.innerHTML = `<div class="paper-frame" aria-hidden="true"><span></span><span></span><span></span><span></span></div><div class="paper-running"><span class="folio-label">${book.title}</span><div class="paper-rule" aria-hidden="true"></div></div><div class="page-content">${index === 0 ? `<header class="page-heading"><h1>${chapterLabel(chapter)}</h1><div class="paper-rule" aria-hidden="true"></div></header>` : ''}<div class="verse-list"></div></div><footer class="paper-footer"><span class="folio-ornament" aria-hidden="true"></span><span class="folio-number">${folio}</span><span class="folio-ornament mirror" aria-hidden="true"></span><span class="sr-only"> из ${pagesTotal} страниц</span></footer>`;
  return page;
}
function composePage(index, pages = reader.pages, book = reader.book, chapter = reader.chapter) {
  const hasIntro = pages[0].length === 0;
  const page = pageShell(index - Number(hasIntro),pages.length,book,chapter,index + 1);
  if (!pages[index].length) {
    page.querySelector('.page-content').innerHTML = `<section class="book-intro"><header class="page-heading"><h1>О книге</h1><div class="paper-rule" aria-hidden="true"></div></header><p>${escape(book.intro)}</p><button class="intro-next" data-action="next-page">К тексту ${icon('arrow')}</button></section>`;
    return page;
  }
  const list = page.querySelector('.verse-list');
  pages[index].forEach(verse => list.append(verseNode(verse,book,chapter)));
  return page;
}
function splitPages(stage, verses, book, chapter) {
  const pages = [[]];
  let page = pageShell(0,1,book,chapter);
  page.classList.add('measure');
  stage.append(page);
  let content = page.querySelector('.page-content');
  let list = page.querySelector('.verse-list');
  for (const verse of verses) {
    const item = verseNode(verse,book,chapter);
    list.append(item);
    const currentPage = pages.at(-1);
    if (content.scrollHeight > content.clientHeight + 1 && currentPage.length) {
      page.remove();
      pages.push([]);
      page = pageShell(pages.length - 1,1,book,chapter);
      page.classList.add('measure');
      stage.append(page);
      content = page.querySelector('.page-content');
      list = page.querySelector('.verse-list');
      list.append(item);
    }
    pages.at(-1).push(verse);
  }
  page.remove();
  return pages;
}
function chapterPages(stage, verses, book, chapter) {
  const pages = splitPages(stage,verses,book,chapter);
  if (chapter === book.start && book.intro) pages.unshift([]);
  return pages;
}
function paginate(anchor, atIntro = reader?.atIntro) {
  if (!reader || !reader.stage.isConnected || reader.transition) return;
  const {stage,verses,book,chapter} = reader;
  const size = Math.max(15,Math.min(33,Number(state.size) || 21));
  stage.style.setProperty('--page-font', `${size}px`);
  const pages = chapterPages(stage,verses,book,chapter);
  reader.pages = pages;
  let index = atIntro && pages[0].length === 0 ? 0 : pages.findIndex(items => items.some(verse => anchor == null || verse[0] >= anchor));
  if (index < 0) index = pages.length - 1;
  reader.page = index;
  reader.atIntro = pages[index].length === 0;
  reader.anchor = pages[index].some(verse => verse[0] === anchor) ? anchor : pages[index][0]?.[0];
  stage.replaceChildren(composePage(index));
  highlightVerse(drawerView?.number);
  refreshReaderControls();
}
function adjacentChapter(direction) {
  const {book,chapter} = reader;
  const next = chapter + direction;
  if (book.chapters[next - book.start]) return {b:book.id,c:next};
  const nextBook = catalog[book.index + direction];
  if (!nextBook) return null;
  return {b:nextBook.id,c:direction === 1 ? nextBook.start : nextBook.start + nextBook.chapters.length - 1};
}
function refreshReaderControls() {
  const {book,chapter,page,pages,anchor} = reader;
  const key = `${book.id}:${chapter}:${anchor}`;
  const count = state.read[`${book.id}:${chapter}`]?.length || 0;
  const isComplete = count >= reader.verses.length;
  const range = pages[page], first = range[0]?.[0], last = range.at(-1)?.[0];
  document.querySelectorAll('[data-action="prev-page"]').forEach(button => button.disabled = page === 0 && !adjacentChapter(-1));
  document.querySelectorAll('[data-action="next-page"]').forEach(button => button.disabled = page === pages.length - 1 && isComplete && !adjacentChapter(1));
  const title = document.querySelector('#reader-position');
  const location = first == null ? 'О книге' : first === last ? 'Стих ' + first : 'Стихи ' + first + '–' + last;
  document.querySelector('.chapter-button small span').textContent = reader.atIntro ? 'О книге' : chapterLabel(chapter);
  title.textContent = `${location} · ${page + 1} из ${pages.length}`;
  document.querySelector('#reader-track').style.width = `${100 * (page + 1) / pages.length}%`;
  const setMark = document.querySelector('#reader-bookmark');
  setMark.disabled = reader.atIntro;
  setMark.setAttribute('aria-pressed',String(Boolean(state.marks[key])));
  const complete = document.querySelector('#read-complete');
  complete.hidden = reader.atIntro;
  complete.innerHTML = isComplete ? `${icon('check')}<span>Глава прочитана</span>` : '<span>Отметить главу прочитанной</span>';
  complete.setAttribute('aria-pressed',String(isComplete));
}
function remember(anchor) {
  const {book,chapter} = reader;
  const entry = {b:book.id,c:chapter,v:anchor,intro:reader.atIntro,t:Date.now()};
  delete state.paused[book.id];
  state.last[book.id] = entry;
  state.history = [entry,...state.history.filter(item => item.b !== book.id || item.c !== chapter)].slice(0,100);
  save();
  history.replaceState(null,'',ref(entry));
}
function markRead(verses) {
  if (!verses.length) return;
  const key = `${reader.book.id}:${reader.chapter}`;
  state.read[key] = [...new Set([...(state.read[key] || []),...verses.map(verse => verse[0])])];
  save();
}
function toggleChapter() {
  const key = `${reader.book.id}:${reader.chapter}`;
  if ((state.read[key]?.length || 0) >= reader.verses.length) {
    delete state.read[key];
    save();
    announce('Глава снята с отметки о прочтении.');
  } else {
    markRead(reader.verses);
    announce('Глава отмечена прочитанной.');
  }
  refreshReaderControls();
}
function bookmark(verse) {
  const {book,chapter} = reader;
  const key = `${book.id}:${chapter}:${verse}`;
  if (state.marks[key]) {
    delete state.marks[key];
    announce('Закладка удалена.');
  } else {
    state.marks[key] = {b:book.id,c:chapter,v:verse,t:Date.now()};
    announce('Закладка добавлена в «Недавнее».');
  }
  save();
  reader.stage.querySelectorAll('.verse').forEach(button => {
    if (Number(button.dataset.verse) !== verse) return;
    const replacement = verseNode(reader.verses.find(item => item[0] === verse));
    const focused = document.activeElement === button;
    button.replaceWith(replacement);
    if (focused && !dialog.open) replacement.focus({preventScroll:true});
  });
  refreshReaderControls();
  if (drawerView?.kind === 'commentary' && drawerView.number === verse) {
    highlightVerse(verse);
    showReadingDrawer({...drawerView,marked:Boolean(state.marks[key])});
  }
}
function previewChapter(entry,direction) {
  const {book:current,chapterData,nearby,stage} = reader;
  const book = byId.get(entry.b);
  const chapters = book === current ? chapterData : nearby.get(book.id);
  const verses = chapters?.[entry.c - book.start];
  if (!verses?.length) return pageShell(0,1,book,entry.c);
  const pages = chapterPages(stage,verses,book,entry.c);
  const forward = entry.b !== current.id ? 0 : pages.findIndex(items => items.length);
  return composePage(direction > 0 ? forward : pages.length - 1,pages,book,entry.c);
}
function beginFold(direction, cornerY = reader.stage.clientHeight) {
  if (!state.curl || reduceMotion.matches) return null;
  const {stage,pages,page} = reader;
  const index = page + direction;
  const entry = pages[index] ? null : adjacentChapter(direction);
  if (!pages[index] && !entry) return null;
  const old = stage.querySelector('.paper');
  const next = entry ? previewChapter(entry,direction) : composePage(index);
  const fold = new PageFold(stage,direction > 0 ? old : next,direction > 0 ? next : old,direction,cornerY);
  reader.transition = {fold,next,old,direction};
  return fold;
}
async function turn(direction, commit = true, byDrag = false) {
  if (!reader || reader.animating || (reader.transition && !byDrag)) return;
  const current = reader;
  const {stage,page,pages} = current;
  const index = page + direction;
  const entry = !pages[index] ? adjacentChapter(direction) : null;
  if (!pages[index] && !entry) {
    if (commit && direction === 1) {
      markRead(pages[page]);
      refreshReaderControls();
      announce('Вы дошли до конца Откровения.');
    }
    return;
  }
  const fold = current.transition?.fold || (commit ? beginFold(direction) : null);
  const transition = current.transition;
  if (fold) {
    current.animating = true;
    await fold.settle(commit,byDrag ? 0 : fold.height * .22);
    fold.remove();
    if (current !== reader || !stage.isConnected) return;
    current.animating = false;
    current.transition = null;
  }
  if (!commit) {
    if (transition) stage.replaceChildren(transition.old);
    return;
  }
  if (direction === 1) markRead(pages[page]);
  if (entry) {
    if (transition) stage.replaceChildren(transition.next);
    chapterTurn = direction === -1 ? entry : null;
    location.hash = ref({...entry,intro:direction > 0 && entry.b !== current.book.id});
    return;
  }
  current.page = index;
  current.atIntro = pages[index].length === 0;
  current.anchor = pages[index][0]?.[0];
  stage.replaceChildren(transition?.next || composePage(index));
  remember(current.anchor);
  refreshReaderControls();
}
function setupGestures(stage) {
  let gesture = null, suppressClick = false;
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || reader?.animating) return;
    const rect = stage.getBoundingClientRect();
    const cornerY = event.clientY - rect.top > stage.clientHeight / 2 ? stage.clientHeight : 0;
    gesture = {x:event.clientX,y:event.clientY,id:event.pointerId,direction:0,cornerY,time:performance.now()};
  });
  stage.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.direction) {
      if (Math.max(Math.abs(dx),Math.abs(dy)) <= 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { gesture = null; return; }
      gesture.direction = dx < 0 ? 1 : -1;
      stage.setPointerCapture(event.pointerId);
      beginFold(gesture.direction,gesture.cornerY);
    }
    event.preventDefault();
    suppressClick = true;
    reader?.transition?.fold.drag(dx,dy);
  });
  const end = event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const {direction,x,time} = gesture;
    gesture = null;
    if (!direction) return;
    const distance = Math.max(0,(x - event.clientX) * direction);
    const progress = reader?.transition?.fold.progress ?? distance * 1.7 / (2 * stage.clientWidth);
    const speed = distance / Math.max(1,performance.now() - time);
    void turn(direction,event.type === 'pointerup' && (progress > .3 || speed > .5),true);
    setTimeout(() => { suppressClick = false; },0);
  };
  stage.addEventListener('pointerup',end);
  stage.addEventListener('pointercancel',end);
  stage.addEventListener('lostpointercapture',event => {
    if (event.target === stage) end(event);
  });
  stage.addEventListener('dragstart',event => event.preventDefault());
  stage.addEventListener('click',event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
  },true);
}
async function showReader(book, chapter, anchor, token, atEnd, atIntro) {
  document.body.classList.add('reading');
  main.innerHTML = '<p class="boot">Открываем страницу…</p>';
  try {
    const chapters = await data(book.id);
    if (token !== routeToken) return;
    const verses = chapters[chapter - book.start];
    if (!verses?.length) throw new Error('Empty chapter');
    if (atEnd) anchor = verses.at(-1)[0];
    const current = {book,chapter,verses,pages:[],anchor,chapterData:chapters,nearby:new Map()};
    reader = current;
    for (const direction of [-1,1]) {
      const entry = adjacentChapter(direction);
      if (entry && entry.b !== book.id) data(entry.b).then(text => current.nearby.set(entry.b,text)).catch(() => {});
    }
    main.innerHTML = `<div class="reader"><header class="reader-head"><a class="reader-back" href="#library">${icon('back')}<span>Библиотека</span></a><button class="chapter-button" data-action="chapters" aria-label="Оглавление" aria-haspopup="dialog"><span>${book.title}</span><small><span>${chapterLabel(chapter)}</span> ${icon('list')}</small></button><div class="reader-actions"><button class="icon-btn type-btn" data-action="type" aria-label="Шрифт и оформление" title="Шрифт и оформление">Аа</button>${iconButton('bookmark','bookmark','Закладка на этой странице','id="reader-bookmark"')}</div></header><div class="reading-grid"><div class="reading-arrow">${iconButton('left','prev-page','Предыдущая страница')}</div><div class="paper-stage"></div><div class="reading-arrow">${iconButton('right','next-page','Следующая страница')}</div></div><footer class="reader-foot"><div class="reader-line"><span id="reader-track"></span></div><div class="reader-foot-inner">${iconButton('left','prev-page','Предыдущая страница')}<span id="reader-position"></span><button id="read-complete" class="mark-chapter" data-action="complete"></button>${iconButton('right','next-page','Следующая страница')}</div></footer></div>`;
    reader.stage = main.querySelector('.paper-stage');
    setupGestures(reader.stage);
    paginate(anchor,atIntro);
    remember(reader.anchor);
    document.fonts.ready.then(() => {
      if (routeToken === token && reader) paginate(reader.anchor);
    });
  } catch (error) {
    if (token !== routeToken) return;
    main.innerHTML = '<div class="empty"><h2>Главу не удалось открыть</h2><p>Если устройство сейчас без сети, проверьте, сохранена ли эта книга.</p><button class="solid" data-action="retry">Повторить</button> <a class="outline" href="#library">Библиотека</a></div>';
  }
}

function openSheet(title, body, label = '', purpose = '') {
  dialog.dataset.purpose = purpose;
  sheetTitle.innerHTML = `${label ? `<div class="eyebrow">${escape(label)}</div>` : ''}<h2 id="dialog-title">${escape(title)}</h2>`;
  sheetContent.innerHTML = body;
  sheetContent.scrollTop = 0;
  if (!dialog.open) {
    dialogOrigin = document.activeElement;
    dialog.showModal();
  }
}
function stopReadingSheet(book) {
  openSheet('Убрать из «Читаю»?',`<p>Книга «${escape(book.title)}» уйдёт из списка. Закладки и прогресс чтения сохранятся.</p><div class="sheet-actions"><button class="outline" data-action="close" autofocus>Отмена</button><button class="solid" data-action="confirm-stop-reading" data-book="${book.id}">Убрать</button></div>`,'','confirm');
}
function stopReading(book) {
  state.paused[book.id] = true;
  save();
  dialog.close();
  fillLibrary();
  const quick = main.querySelector('.quick');
  if (quick) quick.innerHTML = resume() + progressPreview();
  requestAnimationFrame(() => main.querySelector('.remove-reading,.filters [aria-pressed="true"]')?.focus());
  announce('Книга убрана из «Читаю».');
}
function showReadingDrawer(view) {
  drawerView = view;
  readingDrawer({view,open:true,onClose:closeReadingDrawer});
}
function highlightVerse(number = null) {
  reader?.stage?.querySelectorAll('button.verse').forEach(button => {
    button.toggleAttribute('data-selected',number != null && Number(button.dataset.verse) === number);
  });
}
function closeReadingDrawer() {
  if (!drawerView) return;
  const view = drawerView;
  drawerView = null;
  highlightVerse();
  readingDrawer({view,open:false,onClose:closeReadingDrawer});
}
function chapterSheet() {
  const {book,chapter,atIntro} = reader;
  const items = book.chapters.map((length,i) => {
    const n = book.start + i;
    const complete = (state.read[`${book.id}:${n}`]?.length || 0) >= length;
    return {chapter:n,href:ref({b:book.id,c:n}),label:chapterLabel(n),active:!atIntro && n === chapter,complete};
  });
  if (book.intro) items.unshift({chapter:'about',href:ref({b:book.id,intro:true}),label:'О книге',active:atIntro});
  showReadingDrawer({
    kind:'toc', book:book.title, chapter, items, title:'Оглавление',
    onNotes:() => void commentary()
  });
}
function styleSheet() {
  openSheet('Оформление',`<div class="setting-row"><span>Размер текста</span><div class="stepper"><button class="icon-btn" data-action="font-smaller" aria-label="Уменьшить шрифт" ${state.size <= 15 ? 'disabled' : ''}>А−</button><output id="font-value">${state.size}</output><button class="icon-btn" data-action="font-larger" aria-label="Увеличить шрифт" ${state.size >= 33 ? 'disabled' : ''}>А+</button></div></div><div class="setting-row"><span>Бумага</span><div class="tones">${[['paper','Тёплая'],['white','Светлая'],['night','Ночная']].map(([tone,name]) => `<button class="tone tone-${tone}" data-action="tone" data-tone="${tone}" aria-label="${name}" title="${name}" aria-pressed="${state.tone === tone}">Аа</button>`).join('')}</div></div><label class="setting-row"><span>Анимация загиба страницы</span><input id="motion" type="checkbox" ${state.curl ? 'checked' : ''}></label>`);
}
const SOURCE = 'https://github.com/tulubyev/BIble-lopukhin-commentary';
async function notesFor(book, chapter) {
  if (book.id === 'PrMan') {
    const notes = await data('2Chr-notes');
    return {passage:notes[33].filter(([a,b]) => a <= 18 && b >= 18),overview:[],
      label:'К молитве Манассии · 2 Пар 33:18–19'};
  }
  const notes = await data(book.id + '-notes');
  if (book.id === 'Ps' && chapter === 134) {
    return {passage:notes[135] || [],overview:[],label:'По отсылке автора к Псалму 135'};
  }
  const passage = notes[chapter] || [];
  const overview = passage.filter(([start]) => start === 0);
  return {passage,overview};
}
function footnote(entry, kind) {
  const [start,end,text] = entry;
  let label = kind;
  if (!label) label = start ? (start === end ? `Стих ${start}` : `Стихи ${start}–${end}`) : 'Обзор главы';
  return `<section class="note"><h3>${escape(label)}</h3>${text.split('\n').map(line => `<p>${escape(line)}</p>`).join('')}</section>`;
}
function outlineForVerse(overview, verse, lastVerse) {
  for (const [, , text] of overview) {
    const markers = Array.from(text.matchAll(/(?:^|\s)(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?\.\s+(?=[А-ЯЁ«])/gu));
    const sections = markers.map((match, index) => {
      const start = Number(match[1]);
      const end = Number(match[2] || match[1]);
      const description = text.slice(match.index + match[0].length, markers[index + 1]?.index ?? text.length).trim();
      return [start, end, description];
    });
    const sequential = sections.every(([start, end], index) =>
      start <= end && end <= lastVerse && (!index || start > sections[index - 1][1]));
    if (sections.length < 2 || sections[0][0] !== 1 || !sequential) continue;
    const match = sections.find(([start,end]) => verse >= start && verse <= end);
    if (match) return match;
  }
  return null;
}
function stepCommentary(direction) {
  const index = reader?.verses.findIndex(verse => verse[0] === drawerView?.number);
  const target = index == null || index < 0 ? null : reader.verses[index + direction];
  if (target) void commentary(target[0]);
}
async function commentary(verseNumber) {
  const current = reader;
  if (!current) return;
  const {book,chapter,verses} = current;
  const isVerse = verseNumber != null;
  const index = isVerse ? verses.findIndex(verse => verse[0] === verseNumber) : -1;
  const value = verses[index];
  if (isVerse && !value) return;
  if (value) {
    const page = current.pages.findIndex(items => items.some(item => item[0] === verseNumber));
    if (page >= 0 && current.page !== page) {
      current.page = page;
      current.atIntro = false;
      current.stage.replaceChildren(composePage(page));
    }
    current.anchor = verseNumber;
    remember(verseNumber);
    refreshReaderControls();
  }
  highlightVerse(verseNumber);
  const verseRef = verse => verse ? `${book.short} ${chapter}:${verse[0]}` : '';
  const token = (commentary.token || 0) + 1;
  commentary.token = token;
  const view = {
    kind:'commentary', book:book.title, title:value ? verseRef(value) : chapterLabel(chapter),
    quote:value ? safeVerse(value) : '', number:verseNumber, onStep:stepCommentary,
    prev:value ? verseRef(verses[index-1]) : '', next:value ? verseRef(verses[index+1]) : '',
    icons:{left:icon('left'),right:icon('right'),bookmark:icon('bookmark')},
    marked:Boolean(state.marks[`${book.id}:${chapter}:${verseNumber}`]),
    onBookmark:value ? () => bookmark(verseNumber) : null,
    html:'<p class="note-status" role="status">Открываем толкование…</p>'
  };
  showReadingDrawer(view);
  const isCurrent = () => drawerView?.kind === 'commentary' && commentary.token === token && reader === current;
  try {
    const {passage,overview,label} = await notesFor(book,chapter);
    if (!isCurrent()) return;
    const direct = isVerse && !label ? passage.filter(([start,end]) => start > 0 && start <= verseNumber && end >= verseNumber) : [];
    let notesHtml;
    if (direct.length) {
      notesHtml = direct.map(entry => footnote(entry)).join('');
    } else if (label) {
      notesHtml = `<p class="note-status">${escape(label)}</p>` + passage.map(entry => footnote(entry,book.id === 'PrMan' ? 'К молитве' : undefined)).join('');
    } else if (isVerse) {
      const selection = outlineForVerse(overview,verseNumber,verses.at(-1)[0]);
      const [start,end] = selection || [];
      const title = start === end ? `Стих ${start} · по обзору главы` : `Стихи ${start}–${end} · по обзору главы`;
      notesHtml = '<p class="note-status">В этом издании к стиху дан контекст главы.</p>' +
        (selection ? footnote(selection,title) : overview.map(entry => footnote(entry)).join(''));
      const full = selection ? passage : passage.filter(([start]) => start);
      if (full.length) notesHtml += `<details ${overview.length ? '' : 'open'}><summary>Толкование главы</summary>${full.map(entry => footnote(entry)).join('')}</details>`;
    } else {
      notesHtml = passage.map(entry => footnote(entry)).join('');
    }
    showReadingDrawer({...drawerView,html:notesHtml || '<p class="note-status">Для этой главы нет отдельного толкования в цифровом издании.</p>'});
  } catch {
    if (!isCurrent()) return;
    showReadingDrawer({...drawerView,
      html:'<p class="note-status">Толкование не загрузилось. Проверьте сеть или сохраните Библию для чтения офлайн.</p>',
      onRetry:() => void commentary(verseNumber)
    });
  }
}
function optionsSheet() {
  openSheet('Об издании',`<div class="about-body"><p>Библия на русском языке в Синодальном переводе. Толкования взяты из издания Лопухина и его преемников. В некоторых местах толкование дано для группы стихов или главы.</p><p>Чтение, недавние главы и закладки сохраняются в этом браузере.</p><p><a class="source" href="https://github.com/onlydotbible/rst" target="_blank" rel="noopener">Текст Синодального перевода</a> · <a class="source" href="${SOURCE}" target="_blank" rel="noopener">Толковая Библия</a></p><div class="sheet-actions"><button class="solid" data-action="offline" ${offlineBusy ? 'disabled' : ''}>${icon('download')} Сохранить для офлайна</button><button class="outline" data-action="type">Оформление</button></div><p id="offline-status" role="status" class="note-status"></p></div>`);
}
async function install() {
  if (installEvent) {
    await installEvent.prompt();
    installEvent = null;
    return;
  }
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const text = ios ? 'В Safari нажмите «Поделиться» → «На экран Домой». Включите «Открыть как веб‑приложение», если есть такой переключатель, и нажмите «Добавить».' : 'Откройте меню браузера и выберите установку приложения. В Safari на Mac используйте меню «Файл» → «Добавить в Dock».';
  openSheet('Установка приложения',`<div class="about-body"><p>${text}</p><p>Чтобы читать любую книгу и её толкования без сети, сохраните Библию на устройстве.</p><div class="sheet-actions"><button class="solid" data-action="offline" ${offlineBusy ? 'disabled' : ''}>${icon('download')} Сохранить для офлайна</button></div><p id="offline-status" role="status" class="note-status"></p></div>`);
}
async function downloadOffline(button) {
  if (offlineBusy) return;
  if (!('serviceWorker' in navigator) || !isSecureContext) {
    announce('Для офлайн-чтения откройте приложение по HTTPS или на localhost.');
    return;
  }
  offlineBusy = true;
  button.disabled = true;
  const output = document.querySelector('#offline-status');
  const message = text => { if (output?.isConnected) output.textContent = text; };
  message('Подготавливаем книги и толкования…');
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const active = registration?.active || (registration ? (await navigator.serviceWorker.ready).active : null);
    if (!active) throw new Error('Service worker unavailable');
    await new Promise((resolve,reject) => {
      const connection = new MessageChannel();
      let timer;
      const renew = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { connection.port1.close(); reject(new Error('Timeout')); },45000);
      };
      connection.port1.onmessage = ({data:event}) => {
        if (event.type === 'progress') {
          message(`Сохранено ${event.finished} из ${event.total} файлов…`);
          renew();
          return;
        }
        clearTimeout(timer);
        connection.port1.close();
        if (event.type === 'done') resolve();
        else reject(new Error('Download failed'));
      };
      renew();
      active.postMessage({type:'download',books:catalog.map(book => book.id)},[connection.port2]);
    });
    message('Все книги и толкования сохранены на устройстве.');
    announce('Библия готова к чтению без интернета.');
  } catch {
    message('Загрузка прервалась. Нажмите кнопку ещё раз, чтобы продолжить.');
  } finally {
    offlineBusy = false;
    button.disabled = false;
  }
}
async function route() {
  const token = ++routeToken;
  closeShelf();
  closeReadingDrawer();
  toolbar?.unmount();
  toolbar = null;
  if (reader?.transition) reader.transition.fold.remove();
  reader = null;
  commentary.token = (commentary.token || 0) + 1;
  if (dialog.open) dialog.close();
  document.body.classList.remove('reading');
  const [view,id,chapter,verse] = location.hash.slice(1).split('/');
  setNav(view === 'recent' || view === 'progress' ? view : 'library');
  if (view === 'read' && byId.has(id)) {
    const book = byId.get(id);
    const ch = /^\d+$/.test(chapter || '') && book.chapters[Number(chapter) - book.start] ? Number(chapter) : book.start;
    const anchor = /^\d+$/.test(verse || '') ? Number(verse) : undefined;
    window.scrollTo(0,0);
    const atEnd = chapterTurn?.b === id && chapterTurn.c === ch;
    chapterTurn = null;
    await showReader(book,ch,anchor,token,atEnd,chapter === 'about');
    return;
  }
  if (view === 'recent') showRecent();
  else if (view === 'progress') showProgress();
  else showLibrary();
  if (view !== 'main') window.scrollTo(0,0);
}
function changeSize(delta) {
  state.size = Math.max(15,Math.min(33,state.size + delta));
  save();
  if (reader) paginate(reader.anchor);
  sheetContent.querySelector('#font-value').textContent = String(state.size);
  sheetContent.querySelector('[data-action="font-smaller"]').disabled = state.size <= 15;
  sheetContent.querySelector('[data-action="font-larger"]').disabled = state.size >= 33;
}
document.addEventListener('click', event => {
  if (event.target.closest('.skip')) {
    event.preventDefault();
    main.focus();
    return;
  }
  const button = event.target.closest('button');
  if (!button) return;
  const verse = button.dataset.verse != null ? Number(button.dataset.verse) : undefined;
  switch (button.dataset.action) {
    case 'close': dialog.close(); break;
    case 'sources': optionsSheet(); break;
    case 'stop-reading': stopReadingSheet(byId.get(button.dataset.book)); break;
    case 'confirm-stop-reading': stopReading(byId.get(button.dataset.book)); break;
    case 'install': void install(); break;
    case 'offline': void downloadOffline(button); break;
    case 'type': styleSheet(); break;
    case 'font-smaller': changeSize(-1); break;
    case 'font-larger': changeSize(1); break;
    case 'tone':
      state.tone = button.dataset.tone;
      applyTone();
      sheetContent.querySelectorAll('.tone').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
      save();
      break;
    case 'chapters': chapterSheet(); break;
    case 'verse': void commentary(verse); break;
    case 'bookmark': bookmark(reader.anchor); break;
    case 'complete': toggleChapter(); break;
    case 'next-page': void turn(1); break;
    case 'prev-page': void turn(-1); break;
    case 'retry': void route(); break;
  }
});
dialog.addEventListener('click',event => {
  if (event.target === dialog) dialog.close();
  const link = event.target.closest('a[href^="#"]');
  if (link) dialog.close();
});
dialog.addEventListener('close',() => {
  if (dialogOrigin?.isConnected) dialogOrigin.focus({preventScroll:true});
});
document.addEventListener('change',event => {
  if (event.target.id === 'motion') {
    state.curl = event.target.checked;
    save();
  }
});
document.addEventListener('keydown',event => {
  if (!reader || dialog.open || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    if (drawerView?.kind === 'commentary') stepCommentary(direction);
    else if (!drawerView) void turn(direction);
  }
});
window.addEventListener('hashchange',() => void route());
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault();
  installEvent = event;
});
function syncInstallButton() {
  installButton.hidden = standalone.matches || navigator.standalone === true;
}
syncInstallButton();
standalone.addEventListener('change',syncInstallButton);
window.addEventListener('appinstalled',() => {
  installEvent = null;
  installButton.hidden = true;
});
let resizeTimer, layoutWidth = innerWidth;
window.addEventListener('resize',() => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (reader?.stage) paginate(reader.anchor);
    else if (layoutWidth !== innerWidth && document.querySelector('#book-display')) fillLibrary();
    layoutWidth = innerWidth;
  },150);
});
bindIcons();
try {
  catalog = await data('catalog');
  byId = new Map(catalog.map(book => [book.id,book]));
  for (const {chapters} of catalog) {
    totalChapters += chapters.length;
    totalVerses += chapters.reduce((sum,count) => sum + count,0);
  }
  await route();
  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
} catch {
  main.innerHTML = '<div class="empty"><h2>Библиотека не загрузилась</h2><p>Проверьте подключение и обновите страницу.</p></div>';
}

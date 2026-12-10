import React, {useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Button} from '@heroui/react/button';
import {Input} from '@heroui/react/input';
import {Drawer} from '@heroui/react/drawer';

function OutlineIcon({html}) {
  return <span className="hero-icon" aria-hidden="true" dangerouslySetInnerHTML={{__html:html}}/>;
}

const FILTERS = [
  ['all','Все книги'],
  ['old','Ветхий Завет'],
  ['new','Новый Завет'],
  ['reading','Читаю']
];

function LibraryToolbar({filter, mode, query, icons, onFilter, onGrid, onQuery, onOpenResult}) {
  return <>
    <div className="filters" aria-label="Фильтр книг">
      {FILTERS.map(([id,label]) => <Button key={id} size="sm"
        variant={filter === id ? 'secondary' : 'ghost'}
        aria-pressed={filter === id} onPress={() => onFilter(id)}>{label}</Button>)}
    </div>
    <div className="tools-right">
      <label className="search">
        <OutlineIcon html={icons.search}/>
        <Input id="book-search" aria-label="Найти книгу, главу или стих"
          placeholder="Найти книгу…" type="search" defaultValue={query}
          autoComplete="off" onChange={event => onQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') onOpenResult(); }}/>
      </label>
      <Button className="icon-btn grid-toggle" variant="outline" isIconOnly
        aria-label="Переключить полку и каталог" title="Переключить полку и каталог"
        aria-pressed={mode === 'grid'} onPress={onGrid}>
        <OutlineIcon html={mode === 'grid' ? icons.library : icons.grid}/>
      </Button>
    </div>
  </>;
}

function ShelfControls({icons, label, first, last, onSlide}) {
  return <>
    <Button className="icon-btn" variant="outline" size="sm" isIconOnly
      aria-label="Предыдущие книги" title="Предыдущие книги" isDisabled={first} onPress={() => onSlide(-1)}>
      <OutlineIcon html={icons.left}/>
    </Button>
    <span className="shelf-range" aria-live="polite">{label}</span>
    <Button className="icon-btn" variant="outline" size="sm" isIconOnly
      aria-label="Следующие книги" title="Следующие книги" isDisabled={last} onPress={() => onSlide(1)}>
      <OutlineIcon html={icons.right}/>
    </Button>
  </>;
}

export function mountLibraryToolbar(host, actions) {
  const root = createRoot(host);
  return {
    render: state => root.render(<LibraryToolbar {...state} {...actions}/>),
    unmount: () => root.unmount()
  };
}

export function mountShelfControls(host, actions) {
  const root = createRoot(host);
  return {
    render: state => root.render(<ShelfControls {...state} {...actions}/>),
    unmount: () => root.unmount()
  };
}

function ChapterList({view,onClose}) {
  const active = useRef(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => active.current?.scrollIntoView({block:'center',inline:'nearest'}));
    return () => cancelAnimationFrame(frame);
  },[view.chapter]);
  return <>
    <Drawer.Body className="toc-body">
      <ol className="toc-list">
        {view.items.map(item => <li key={item.chapter}>
          <a href={item.href} ref={item.active ? active : null} aria-current={item.active ? 'page' : undefined} onClick={onClose}>
            <span>{item.label}</span>
            {item.complete && <span className="toc-complete" aria-label="Прочитано">✓</span>}
          </a>
        </li>)}
      </ol>
    </Drawer.Body>
    <div className="toc-foot"><Button variant="outline" onPress={view.onNotes}>Толкование главы</Button></div>
  </>;
}

function CommentaryBody({view}) {
  const body = useRef(null);
  useEffect(() => { body.current?.scrollTo({top:0}); },[view.title]);
  return <>
    <Drawer.Body className="comment-body" ref={body}>
      <div className="notes" dangerouslySetInnerHTML={{__html:view.html}}/>
      {view.onRetry && <Button variant="outline" onPress={view.onRetry}>Повторить</Button>}
    </Drawer.Body>
    {view.onBookmark && <div className="comment-navigation">
      <Button variant="outline" onPress={() => view.onStep(-1)} isDisabled={!view.prev}
        aria-label="Предыдущий стих"><OutlineIcon html={view.icons.left}/><span>{view.prev || 'Назад'}</span></Button>
      <Button variant="ghost" isIconOnly onPress={view.onBookmark} aria-pressed={view.marked}
        aria-label={view.marked ? 'Убрать закладку' : 'Сохранить закладку'}>
        <OutlineIcon html={view.icons.bookmark}/>
      </Button>
      <Button variant="outline" onPress={() => view.onStep(1)} isDisabled={!view.next}
        aria-label="Следующий стих"><span>{view.next || 'Дальше'}</span><OutlineIcon html={view.icons.right}/></Button>
    </div>}
  </>;
}

function ReadingDrawer({open,view,onClose}) {
  if (!view) return null;
  const toc = view.kind === 'toc';
  return <Drawer key={view.kind} isOpen={open} onOpenChange={value => { if (!value) onClose(); }}>
    <Drawer.Backdrop variant="blur" className="reading-drawer-backdrop">
      <Drawer.Content placement={toc ? 'left' : 'bottom'} className="reading-drawer-content">
        <Drawer.Dialog className={`reading-drawer-dialog ${toc ? 'toc-drawer' : 'comment-drawer'}`}>
          <Drawer.CloseTrigger className="reading-drawer-close" aria-label="Закрыть"/>
          <header className={toc ? 'toc-head' : 'comment-head'}>
            <p className="drawer-kicker">{view.book}</p>
            <Drawer.Heading>{view.title}</Drawer.Heading>
            {toc && <div className="paper-rule" aria-hidden="true"/>}
            {view.quote && <blockquote dangerouslySetInnerHTML={{__html:view.quote}}/>}
          </header>
          {toc ? <ChapterList view={view} onClose={onClose}/> : <CommentaryBody view={view}/>}
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  </Drawer>;
}

export function mountReadingDrawer(host) {
  const root = createRoot(host);
  return state => root.render(<ReadingDrawer {...state}/>);
}

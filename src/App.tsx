import { useMemo, useState } from 'react'
import {
  Archive, ArrowLeft, Check, CheckCheck, ChevronDown, CircleHelp, FilePlus2,
  Image, Info, Menu, MessageCircle, MoreHorizontal, Paperclip, PenSquare,
  Phone, Plus, Search, Send, Settings, Smile, Users, Video, X
} from 'lucide-react'

type Message = { id: number; text: string; time: string; own?: boolean }
type Chat = { id: number; name: string; initials: string; color: string; preview: string; time: string; online?: boolean; unread?: number; messages: Message[] }

const initialChats: Chat[] = [
  { id: 1, name: 'Александр', initials: 'А', color: 'blue', preview: 'Скинь потом ссылку', time: '15:24', online: true, messages: [
    { id: 1, text: 'Привет! Как проект продвигается?', time: '15:18' },
    { id: 2, text: 'Нормально, уже собираю первую версию WinGram', time: '15:20', own: true },
    { id: 3, text: 'Выглядит интересно. Покажешь, когда будет готово?', time: '15:22' },
    { id: 4, text: 'Да, конечно. Скину потом ссылку', time: '15:24', own: true },
  ]},
  { id: 2, name: 'Команда', initials: 'К', color: 'violet', preview: 'Договорились 👍', time: '14:52', unread: 2, messages: [
    { id: 1, text: 'На сегодня всё?', time: '14:49' },
    { id: 2, text: 'Да, продолжим завтра', time: '14:50', own: true },
    { id: 3, text: 'Договорились 👍', time: '14:52' },
  ]},
  { id: 3, name: 'Мама', initials: 'М', color: 'rose', preview: 'Не забудь написать', time: '13:07', messages: [
    { id: 1, text: 'Ты скоро будешь?', time: '13:04' },
    { id: 2, text: 'Да, скоро', time: '13:05', own: true },
    { id: 3, text: 'Не забудь написать', time: '13:07' },
  ]},
  { id: 4, name: 'Илья', initials: 'И', color: 'green', preview: 'Ахах, понял', time: 'Вчера', messages: [
    { id: 1, text: 'Ахах, понял', time: '20:41' },
  ]},
  { id: 5, name: 'Избранное', initials: '★', color: 'gold', preview: 'Заметки и сохранённые сообщения', time: 'Пн', messages: [
    { id: 1, text: 'Здесь будут твои сохранённые сообщения.', time: '12:00' },
  ]},
]

export default function App() {
  const [chats, setChats] = useState(initialChats)
  const [activeId, setActiveId] = useState(1)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [mobileChat, setMobileChat] = useState(false)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  const active = chats.find(chat => chat.id === activeId) ?? chats[0]
  const filtered = useMemo(() => chats.filter(chat => chat.name.toLowerCase().includes(query.toLowerCase())), [chats, query])

  function sendMessage() {
    const value = draft.trim()
    if (!value) return
    const now = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    setChats(current => current.map(chat => chat.id === activeId
      ? { ...chat, preview: value, time: now, messages: [...chat.messages, { id: Date.now(), text: value, time: now, own: true }] }
      : chat))
    setDraft('')
  }

  function createChat() {
    const name = newName.trim()
    if (!name) return
    const id = Math.max(...chats.map(chat => chat.id)) + 1
    const chat: Chat = { id, name, initials: name.slice(0, 1).toUpperCase(), color: 'teal', preview: 'Чат создан', time: 'Сейчас', messages: [{ id: Date.now(), text: 'Чат создан. Напиши первое сообщение!', time: 'Сейчас' }] }
    setChats(current => [chat, ...current])
    setActiveId(id)
    setNewName('')
    setNewChatOpen(false)
    setMobileChat(true)
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileChat ? 'hide-mobile' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><MessageCircle size={21} strokeWidth={2.5} /></div>
          <div className="brand-name">Win<span>Gram</span><small>MESSENGER</small></div>
          <button className="icon-btn sidebar-menu" aria-label="Меню"><Menu size={19} /></button>
        </div>
        <div className="search-wrap"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск" /><kbd>⌘ K</kbd></div>
        <div className="list-heading"><span>СООБЩЕНИЯ</span><button className="icon-btn small" onClick={() => setNewChatOpen(true)} aria-label="Новый чат"><PenSquare size={17} /></button></div>
        <div className="chat-list">
          {filtered.map(chat => (
            <button key={chat.id} className={`chat-item ${activeId === chat.id ? 'selected' : ''}`} onClick={() => { setActiveId(chat.id); setMobileChat(true) }}>
              <div className={`avatar ${chat.color}`}>{chat.initials}{chat.online && <i />}</div>
              <div className="chat-copy"><div className="chat-top"><strong>{chat.name}</strong><time>{chat.time}</time></div><div className="chat-bottom"><span>{chat.preview}</span>{chat.unread && <b>{chat.unread}</b>}</div></div>
            </button>
          ))}
          {filtered.length === 0 && <div className="empty-search">Ничего не найдено</div>}
        </div>
        <div className="sidebar-bottom"><div className="profile-avatar">D</div><div className="profile-copy"><strong>Мой профиль</strong><span>В сети</span></div><button className="icon-btn"><Settings size={18} /></button></div>
      </aside>

      <section className={`conversation ${mobileChat ? 'show-mobile' : ''}`}>
        <header className="chat-header">
          <button className="icon-btn back-btn" onClick={() => setMobileChat(false)} aria-label="Назад"><ArrowLeft size={19} /></button>
          <div className={`avatar header-avatar ${active.color}`}>{active.initials}{active.online && <i />}</div>
          <button className="header-person" onClick={() => setDetailsOpen(!detailsOpen)}><strong>{active.name}</strong><span>{active.online ? 'в сети' : 'был(а) недавно'}</span></button>
          <div className="header-actions"><button className="icon-btn" aria-label="Аудиозвонок"><Phone size={19} /></button><button className="icon-btn" aria-label="Видеозвонок"><Video size={20} /></button><button className="icon-btn" onClick={() => setDetailsOpen(!detailsOpen)} aria-label="Информация"><Info size={19} /></button><button className="icon-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Ещё"><MoreHorizontal size={21} /></button></div>
          {menuOpen && <div className="dropdown"><button onClick={() => { setDetailsOpen(true); setMenuOpen(false) }}>Информация о чате</button><button onClick={() => setMenuOpen(false)}>Очистить поиск</button></div>}
        </header>
        <div className="message-area">
          <div className="date-pill">СЕГОДНЯ</div>
          {active.messages.map(message => (
            <div key={message.id} className={`message-row ${message.own ? 'mine' : ''}`}>
              <div className="bubble">{message.text}<div className="message-meta"><time>{message.time}</time>{message.own && <CheckCheck size={14} />}</div></div>
            </div>
          ))}
          <div className="demo-note">Это демонстрационный чат WinGram. Сообщения пока хранятся только в этой вкладке.</div>
        </div>
        <form className="composer" onSubmit={e => { e.preventDefault(); sendMessage() }}>
          <button type="button" className="icon-btn attach-btn" aria-label="Прикрепить файл"><Paperclip size={20} /></button>
          <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Сообщение..." />
          <button type="button" className="icon-btn emoji-btn" aria-label="Эмодзи"><Smile size={20} /></button>
          <button type="submit" className="send-btn" disabled={!draft.trim()} aria-label="Отправить"><Send size={18} /></button>
        </form>
      </section>

      {detailsOpen && <aside className="details-panel"><div className="details-head"><strong>Информация</strong><button className="icon-btn" onClick={() => setDetailsOpen(false)}><X size={18} /></button></div><div className={`avatar details-avatar ${active.color}`}>{active.initials}</div><h2>{active.name}</h2><p>{active.online ? '● В сети' : 'Был(а) недавно'}</p><div className="details-line"><span>Тип чата</span><b>Личный чат</b></div><div className="details-line"><span>Платформа</span><b>WinGram</b></div><button className="details-action"><Users size={16} /> Общие группы</button><button className="details-action"><Archive size={16} /> Архивировать чат</button></aside>}

      {newChatOpen && <div className="modal-backdrop" onClick={() => setNewChatOpen(false)}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-title"><strong>Новый чат</strong><button className="icon-btn" onClick={() => setNewChatOpen(false)}><X size={18} /></button></div><label>Имя контакта</label><input autoFocus value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createChat()} placeholder="Например, Никита" /><button className="primary-btn" onClick={createChat} disabled={!newName.trim()}><Plus size={17} /> Создать чат</button></div></div>}
    </main>
  )
}
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, CheckCheck, Info, Menu, MessageCircle, MoreHorizontal, Paperclip, PenSquare, Search, Send, Settings, Smile, Users, Video, X, LogOut } from 'lucide-react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'

type Message = { id: string; text: string; time: string; own: boolean }
type Chat = { id: string; userId: string; name: string; username: string; initials: string; color: string; preview: string; time: string; messages: Message[] }
const colors = ['blue', 'violet', 'rose', 'green', 'teal', 'gold']
const formatTime = (value: string) => new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [authError, setAuthError] = useState('')
  const [chats, setChats] = useState<Chat[]>([])
  const [activeId, setActiveId] = useState('')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [mobileChat, setMobileChat] = useState(false)
  const [loadingChats, setLoadingChats] = useState(false)
  const [chatError, setChatError] = useState('')
  const active = chats.find(chat => chat.id === activeId) ?? null
  const filtered = useMemo(() => chats.filter(chat => (chat.name + ' ' + chat.username).toLowerCase().includes(query.toLowerCase())), [chats, query])

  const loadChats = useCallback(async () => {
    if (!supabase || !session) return
    setLoadingChats(true)
    const { data, error } = await supabase.rpc('get_my_conversations')
    if (error) { setChatError(error.message); setLoadingChats(false); return }
    const rows = (data ?? []) as Array<{conversation_id:string;user_id:string;username:string;display_name:string;last_message:string;updated_at:string}>
    const next: Chat[] = rows.map((row, index) => ({
      id: row.conversation_id, userId: row.user_id, name: row.display_name || row.username,
      username: row.username, initials: (row.display_name || row.username).slice(0, 1).toUpperCase(),
      color: colors[index % colors.length], preview: row.last_message || 'Начните общение',
      time: row.updated_at ? formatTime(row.updated_at) : '', messages: []
    }))
    setChats(next)
    setActiveId(current => current && next.some(chat => chat.id === current) ? current : (next[0]?.id ?? ''))
    setLoadingChats(false); setChatError('')
  }, [session])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setUser(data.session?.user ?? null) })
    const listener = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next); setUser(next?.user ?? null)
      if (!next) { setChats([]); setActiveId('') }
    })
    return () => listener.data.subscription.unsubscribe()
  }, [])

  useEffect(() => { if (session) void loadChats() }, [session, loadChats])

  useEffect(() => {
    if (!supabase || !active) return
    let alive = true
    const loadMessages = async () => {
      const { data, error } = await supabase!.from('messages').select('id, body, sender_id, created_at')
        .eq('conversation_id', active.id).order('created_at', { ascending: true }).limit(300)
      if (!alive) return
      if (error) { setChatError(error.message); return }
      const messages: Message[] = (data ?? []).map((item: any) => ({
        id: item.id, text: item.body, time: formatTime(item.created_at), own: item.sender_id === user?.id
      }))
      setChats(current => current.map(chat => chat.id === active.id ? { ...chat, messages } : chat))
    }
    void loadMessages()
    const channel = supabase.channel('messages-' + active.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + active.id }, () => { void loadMessages(); void loadChats() })
      .subscribe()
    return () => { alive = false; void supabase!.removeChannel(channel) }
  }, [activeId, active?.id, user?.id, loadChats])

  async function handleAuth(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setAuthBusy(true); setAuthError(''); setAuthNotice('')
    if (authMode === 'signup') {
      const clean = username.trim().toLowerCase()
      if (!/^[a-z0-9_]{3,24}$/.test(clean)) { setAuthError('Ник: 3–24 символа, латинские буквы, цифры и _'); setAuthBusy(false); return }
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { username: clean, display_name: displayName.trim() || clean } } })
      if (error) setAuthError(error.message)
      else if (!data.session) setAuthNotice('Аккаунт создан. Проверь почту и подтверди адрес, затем войди.')
      else setAuthNotice('Аккаунт создан. Добро пожаловать в WinGram!')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setAuthError(error.message)
    }
    setAuthBusy(false)
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault()
    const value = draft.trim()
    if (!supabase || !active || !user || !value) return
    setDraft('')
    const { error } = await supabase.from('messages').insert({ conversation_id: active.id, sender_id: user.id, body: value })
    if (error) { setDraft(value); setChatError(error.message) } else { await loadChats() }
  }

  async function createChat(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !newUsername.trim()) return
    setChatError('')
    const { data, error } = await supabase.rpc('create_direct_conversation', { p_username: newUsername.trim() })
    if (error) { setChatError(error.message); return }
    const id = data as string
    setNewChatOpen(false); setNewUsername(''); setMobileChat(true)
    await loadChats(); setActiveId(id)
  }

  async function signOut() { if (supabase) await supabase.auth.signOut() }

  if (!isSupabaseConfigured || !supabase) return <main className="setup-screen"><div className="setup-card">
    <div className="brand-mark"><MessageCircle size={23}/></div><div className="brand-name">Win<span>Gram</span></div>
    <h1>Подключи сервер WinGram</h1><p>Создай проект Supabase, чтобы включить реальные аккаунты и переписку.</p>
    <ol><li>Создай проект на <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com</a>.</li><li>В SQL Editor выполни <code>supabase/schema.sql</code> из репозитория.</li><li>Скопируй Project URL и публичный anon / publishable key.</li><li>Добавь их как <code>VITE_SUPABASE_URL</code> и <code>VITE_SUPABASE_ANON_KEY</code>.</li></ol>
    <div className="setup-note">Не используй service_role key в браузере — он секретный.</div><a className="primary-link" href="https://github.com/diazz27kryt/WinGram" target="_blank" rel="noreferrer">Открыть репозиторий</a>
  </div></main>

  if (!session || !user) return <main className="auth-screen"><form className="auth-card" onSubmit={handleAuth}>
    <div className="auth-brand"><div className="brand-mark"><MessageCircle size={22}/></div><div className="brand-name">Win<span>Gram</span><small>MESSENGER</small></div></div>
    <h1>{authMode === 'login' ? 'С возвращением' : 'Создать аккаунт'}</h1><p className="auth-subtitle">{authMode === 'login' ? 'Войди, чтобы продолжить общение.' : 'Зарегистрируйся и найди друзей по нику.'}</p>
    {authMode === 'signup' && <><label>Имя</label><input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Как тебя показывать в чатах" maxLength={40}/><label>Ник</label><input value={username} onChange={e => setUsername(e.target.value)} placeholder="например, win_user" autoCapitalize="none" maxLength={24}/></>}
    <label>Электронная почта</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/>
    <label>Пароль</label><input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="Минимум 6 символов" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}/>
    {authError && <div className="form-error">{authError}</div>}{authNotice && <div className="form-notice">{authNotice}</div>}
    <button className="primary-btn auth-submit" disabled={authBusy}>{authBusy ? 'Подожди…' : authMode === 'login' ? 'Войти' : 'Зарегистрироваться'}</button>
    <button type="button" className="auth-switch" onClick={() => {setAuthMode(authMode === 'login' ? 'signup' : 'login');setAuthError('');setAuthNotice('')}}>{authMode === 'login' ? 'Нет аккаунта? Создать' : 'Уже есть аккаунт? Войти'}</button>
  </form></main>

  return <main className="app-shell">
    <aside className={'sidebar ' + (mobileChat ? 'hide-mobile' : '')}>
      <div className="brand-row"><div className="brand-mark"><MessageCircle size={21}/></div><div className="brand-name">Win<span>Gram</span><small>MESSENGER</small></div><button className="icon-btn sidebar-menu" aria-label="Меню"><Menu size={19}/></button></div>
      <div className="search-wrap"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск чатов"/></div>
      <div className="list-heading"><span>СООБЩЕНИЯ</span><button className="icon-btn small" onClick={() => setNewChatOpen(true)} aria-label="Новый чат"><PenSquare size={17}/></button></div>
      <div className="chat-list">{loadingChats && <div className="empty-search">Загружаю чаты…</div>}
        {!loadingChats && filtered.map(chat => <button key={chat.id} className={'chat-item ' + (activeId === chat.id ? 'selected' : '')} onClick={() => {setActiveId(chat.id);setMobileChat(true)}}>
          <div className={'avatar ' + chat.color}>{chat.initials}</div><div className="chat-copy"><div className="chat-top"><strong>{chat.name}</strong><time>{chat.time}</time></div><div className="chat-bottom"><span>@{chat.username} · {chat.preview}</span></div></div>
        </button>)}
        {!loadingChats && filtered.length === 0 && <div className="empty-search">Пока нет чатов.<br/>Нажми на значок нового чата.</div>}
      </div>
      <div className="sidebar-bottom"><div className="profile-avatar">{(user.user_metadata?.display_name || user.email || 'W').slice(0,1).toUpperCase()}</div><div className="profile-copy"><strong>{user.user_metadata?.display_name || user.email}</strong><span>@{user.user_metadata?.username || 'wingram-user'}</span></div><button className="icon-btn" onClick={signOut} aria-label="Выйти"><LogOut size={18}/></button></div>
    </aside>
    <section className={'conversation ' + (mobileChat ? 'show-mobile' : '')}>
      <header className="chat-header"><button className="icon-btn back-btn" onClick={() => setMobileChat(false)} aria-label="Назад"><ArrowLeft size={19}/></button>
        {active ? <><div className={'avatar header-avatar ' + active.color}>{active.initials}</div><button className="header-person" onClick={() => setDetailsOpen(!detailsOpen)}><strong>{active.name}</strong><span>@{active.username}</span></button></> : <div className="header-person"><strong>WinGram</strong><span>Выбери чат слева</span></div>}
        <div className="header-actions"><button className="icon-btn" aria-label="Звонок"><Video size={19}/></button><button className="icon-btn" onClick={() => setDetailsOpen(!detailsOpen)} aria-label="Информация"><Info size={19}/></button></div>
      </header>
      <div className="message-area">{active ? <><div className="date-pill">ПЕРЕПИСКА</div>{active.messages.map(message => <div key={message.id} className={'message-row ' + (message.own ? 'mine' : '')}><div className="bubble">{message.text}<div className="message-meta"><time>{message.time}</time>{message.own && <CheckCheck size={14}/>}</div></div></div>)}{active.messages.length === 0 && <div className="empty-conversation">Это начало вашей переписки. Отправь первое сообщение!</div>}</> : <div className="empty-conversation welcome"><div className="brand-mark"><MessageCircle size={28}/></div><h2>Добро пожаловать в WinGram</h2><p>Найди пользователя по нику и начни переписку.</p><button className="primary-btn" onClick={() => setNewChatOpen(true)}>Создать чат</button></div>}</div>
      {active && <form className="composer" onSubmit={sendMessage}><button type="button" className="icon-btn attach-btn" aria-label="Прикрепить файл"><Paperclip size={20}/></button><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Сообщение…"/><button type="button" className="icon-btn emoji-btn" aria-label="Эмодзи"><Smile size={20}/></button><button type="submit" className="send-btn" disabled={!draft.trim()} aria-label="Отправить"><Send size={18}/></button></form>}
    </section>
    {detailsOpen && active && <aside className="details-panel"><div className="details-head"><strong>Информация</strong><button className="icon-btn" onClick={() => setDetailsOpen(false)}><X size={18}/></button></div><div className={'avatar details-avatar ' + active.color}>{active.initials}</div><h2>{active.name}</h2><p>@{active.username}</p><div className="details-line"><span>Тип чата</span><b>Личный чат</b></div><div className="details-line"><span>Платформа</span><b>WinGram</b></div><button className="details-action"><Users size={16}/> Общие группы — скоро</button></aside>}
    {newChatOpen && <div className="modal-backdrop" onClick={() => setNewChatOpen(false)}><form className="modal" onSubmit={createChat} onClick={e => e.stopPropagation()}><div className="modal-title"><strong>Новый чат</strong><button type="button" className="icon-btn" onClick={() => setNewChatOpen(false)}><X size={18}/></button></div><label>Ник пользователя</label><input autoFocus value={newUsername} onChange={e => setNewUsername(e.target.value)} placeholder="например, alex_123" autoCapitalize="none"/><p className="modal-hint">Оба пользователя должны иметь аккаунт WinGram.</p><button className="primary-btn" disabled={!newUsername.trim()}>Найти и открыть чат</button></form></div>}
    {chatError && <button className="toast-error" onClick={() => setChatError('')}>{chatError} <X size={14}/></button>}
  </main>
}

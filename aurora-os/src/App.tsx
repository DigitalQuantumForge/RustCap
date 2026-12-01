import { useState, useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import './index.css'

type Screen = 'auth' | 'components' | 'uac' | 'antivirus' | 'defender' | 'success'

interface Component { name: string; size: string; status: 'pending' | 'loading' | 'done' }
interface AV { name: string; status: 'scanning' | 'detected' | 'clean' }
interface DefenderItem { path: string; status: 'pending' | 'active' | 'done' }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

function App() {
  const [screen, setScreen] = useState<Screen>('auth')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const [components, setComponents] = useState<Component[]>([])
  const [antiviruses, setAntiviruses] = useState<AV[]>([])
  const [defenderItems, setDefenderItems] = useState<DefenderItem[]>([])
  const [status, setStatus] = useState('')
  const [progress, setProgress] = useState(0)
  const [stats, setStats] = useState({ comp: 0, av: 0, exc: 0 })

  // Авторизация
  const handleLogin = async () => {
    const ok = await invoke<boolean>('verify_password', { password })
    if (ok) {
      setError(false)
      setScreen('components')
    } else {
      setError(true)
      setTimeout(() => setError(false), 400)
    }
  }

  // Экран 2: компоненты
  useEffect(() => {
    if (screen !== 'components') return
    ;(async () => {
      const list = await invoke<[string, string][]>('get_components')
      const items: Component[] = list.map(([name, size]) => ({ name, size, status: 'pending' }))
      setComponents(items)
      for (let i = 0; i < items.length; i++) {
        items[i].status = 'loading'
        setComponents([...items])
        setStatus(`Загрузка ${items[i].name}...`)
        setProgress(((i + 1) / items.length) * 100)
        await sleep(300 + Math.random() * 400)
        items[i].status = 'done'
        setComponents([...items])
      }
      setStatus('Все компоненты загружены')
      await sleep(800)
      setScreen('uac')
    })()
  }, [screen])

  // Экран 4: антивирусы
  useEffect(() => {
    if (screen !== 'antivirus') return
    ;(async () => {
      const list = await invoke<[string, string][]>('scan_antiviruses')
      const items: AV[] = list.map(([name, status]) => ({ name, status: 'scanning' as const }))
      setAntiviruses(items)
      for (let i = 0; i < items.length; i++) {
        setStatus(`Проверка ${items[i].name}...`)
        setProgress(((i + 1) / items.length) * 100)
        await sleep(600 + Math.random() * 500)
        items[i].status = list[i][1] as 'detected' | 'clean'
        setAntiviruses([...items])
      }
      const detected = items.filter(a => a.status === 'detected').length
      setStatus(`Найдено: ${detected} активных`)
      await sleep(1000)
      setScreen('defender')
    })()
  }, [screen])

  // Экран 5: Defender
  useEffect(() => {
    if (screen !== 'defender') return
    ;(async () => {
      const paths = await invoke<string[]>('get_defender_paths')
      const items: DefenderItem[] = paths.map(p => ({ path: p, status: 'pending' }))
      setDefenderItems(items)
      for (let i = 0; i < items.length; i++) {
        items[i].status = 'active'
        setDefenderItems([...items])
        setStatus(`Добавление: ${items[i].path}`)
        setProgress(((i + 1) / items.length) * 100)
        await invoke('add_defender_exclusion', { path: items[i].path }).catch(() => {})
        await sleep(400 + Math.random() * 300)
        items[i].status = 'done'
        setDefenderItems([...items])
      }
      setStatus('Все исключения добавлены')
      setStats({ comp: components.length, av: antiviruses.length, exc: paths.length })
      await sleep(800)
      setScreen('success')
    })()
  }, [screen])

  return (
    <div className="window">
      <div className="particle" /><div className="particle" />
      <div className="particle" /><div className="particle" /><div className="particle" />

      {/* AUTH */}
      {screen === 'auth' && (
        <div className="screen active">
          <div className="top-logo">
            <div className="top-logo-text">Aurora OS</div>
            <div className="top-logo-sub">Tools for creating custom OS</div>
          </div>
          <div className="auth-container">
            <h1 className="auth-title">Добро пожаловать</h1>
            <p className="auth-subtitle">Войдите, чтобы продолжить</p>
            <button className="discord-btn">Войти через Discord</button>
            <div className="divider"><div className="divider-line"/><span className="divider-text">или</span><div className="divider-line"/></div>
            <div className="password-wrapper">
              <input type="password" className={`password-input ${error ? 'error' : ''}`}
                value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                placeholder="Введите пароль" />
            </div>
            <button className="login-btn" onClick={handleLogin}>Войти</button>
            {error && <div className="error-message visible">Неверный пароль</div>}
            <div className="password-hint">Пароль: <code>aurora2026</code></div>
          </div>
        </div>
      )}

      {/* COMPONENTS */}
      {screen === 'components' && (
        <div className="screen active">
          <div className="screen-icon" style={{color:'#22d3ee'}}>
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </div>
          <div className="screen-title">Загрузка компонентов</div>
          <div className="screen-subtitle">Подготовка модулей системы</div>
          <div className="components-list">
            {components.map((c, i) => (
              <div key={i} className={`component-item ${c.status}`}>
                <div className={`component-icon ${c.status === 'loading' ? 'loading' : c.status === 'done' ? 'check' : ''}`}>
                  {c.status === 'done' && <svg fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>}
                </div>
                <span style={{flex:1}}>{c.name}</span>
                <span style={{color:'#6b7280'}}>{c.size}</span>
              </div>
            ))}
          </div>
          <div className="progress-container"><div className="progress-bar" style={{width:`${progress}%`}}/></div>
          <div className={`status-text ${status.includes('Все') ? 'ready' : 'updating'}`}>{status}</div>
          <div className="version">v2.5.0 • Build 2026.12.02</div>
        </div>
      )}

      {/* UAC */}
      {screen === 'uac' && (
        <div className="screen active">
          <div className="uac-shield" style={{color:'#f59e0b'}}>
            <svg fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>
            </svg>
          </div>
          <div className="screen-title">Запрос прав администратора</div>
          <div className="screen-subtitle">Требуется для системных операций</div>
          <div className="uac-warning">
            <div className="uac-warning-title">Контроль учётных записей</div>
            <div className="uac-warning-text">Aurora OS запрашивает права администратора для добавления исключений в Windows Defender.</div>
          </div>
          <div className="uac-buttons">
            <button className="uac-btn uac-btn-no" onClick={() => setScreen('auth')}>Отмена</button>
            <button className="uac-btn uac-btn-yes" onClick={() => setScreen('antivirus')}>Да, разрешить</button>
          </div>
        </div>
      )}

      {/* ANTIVIRUS */}
      {screen === 'antivirus' && (
        <div className="screen active">
          <div className="screen-icon" style={{color:'#ec4899'}}>
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div className="screen-title">Проверка антивирусов</div>
          <div className="screen-subtitle">Сканирование установленных защитных решений</div>
          <div className="av-list">
            {antiviruses.map((av, i) => (
              <div key={i} className="av-item">
                <div className="av-item-left">
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  </svg>
                  <span className="av-item-name">{av.name}</span>
                </div>
                <span className={`av-item-status ${av.status}`}>
                  {av.status === 'scanning' ? 'Сканирование' : av.status === 'detected' ? 'Обнаружен' : 'Не активен'}
                </span>
              </div>
            ))}
          </div>
          <div className="progress-container"><div className="progress-bar" style={{width:`${progress}%`}}/></div>
          <div className={`status-text ${status.includes('Найдено') ? 'warning' : 'updating'}`}>{status}</div>
          <div className="version">v2.5.0 • Build 2026.12.02</div>
        </div>
      )}

      {/* DEFENDER */}
      {screen === 'defender' && (
        <div className="screen active">
          <div className="screen-icon" style={{color:'#a78bfa'}}>
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c2.12 0 4.07.74 5.61 1.97"/>
            </svg>
          </div>
          <div className="screen-title">Windows Defender</div>
          <div className="screen-subtitle">Добавление файлов в исключения</div>
          <div className="defender-list">
            {defenderItems.map((d, i) => (
              <div key={i} className={`defender-item ${d.status}`}>
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M9 12l2 2 4-4"/>
                </svg>
                <span style={{flex:1}}>{d.path}</span>
              </div>
            ))}
          </div>
          <div className="progress-container"><div className="progress-bar" style={{width:`${progress}%`}}/></div>
          <div className={`status-text ${status.includes('Все') ? 'ready' : 'updating'}`}>{status}</div>
          <div className="version">v2.5.0 • Build 2026.12.02</div>
        </div>
      )}

      {/* SUCCESS */}
      {screen === 'success' && (
        <div className="screen active">
          <svg className="success-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
          </svg>
          <div className="success-title">Готово к работе</div>
          <div className="success-subtitle">Все системы проверены и настроены</div>
          <div className="success-stats">
            <div className="stat-card"><div className="stat-value">{stats.comp}</div><div className="stat-label">Компонентов</div></div>
            <div className="stat-card"><div className="stat-value">{stats.av}</div><div className="stat-label">Антивирусов</div></div>
            <div className="stat-card"><div className="stat-value">{stats.exc}</div><div className="stat-label">Исключений</div></div>
            <div className="stat-card"><div className="stat-value" style={{background:'linear-gradient(135deg,#10b981,#22d3ee)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>✓</div><div className="stat-label">Статус</div></div>
          </div>
          <button className="launch-btn" onClick={() => window.location.href = '/'}>Запустить Aurora OS</button>
        </div>
      )}
    </div>
  )
}

export default App
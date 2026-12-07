import { useEffect, useState } from "react";
import "./accounts.css";

interface Account {
  name: string; enabled: boolean; description: string; source: string;
  isAdmin: boolean; protected: boolean;
}

const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function inv<T>(cmd: string, fallback: T, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri) return fallback;
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

export default function Accounts() {
  const [list, setList] = useState<Account[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ name: string; field: "rename" | "desc" | "pw"; value: string } | null>(null);

  const load = async () => {
    try { setList(await inv<Account[]>("list_accounts", [])); }
    catch (e) { setMsg(String(e)); }
  };
  useEffect(() => { load(); }, []);

  const run = async (cmd: string, args: Record<string, unknown>) => {
    setBusy(true); setMsg("");
    try { setMsg(await inv<string>(cmd, "", args)); }
    catch (e) { setMsg(String(e)); }
    await load(); setBusy(false);
  };

  const submitEdit = async () => {
    if (!edit) return;
    if (edit.field === "rename") await run("account_rename", { old: edit.name, new: edit.value });
    if (edit.field === "desc") await run("account_set_description", { name: edit.name, desc: edit.value });
    if (edit.field === "pw") await run("account_reset_password", { name: edit.name, password: edit.value });
    setEdit(null);
  };

  return (
    <div className="ac-wrap">
      <div className="ac-head"><h4>Учётные записи Windows</h4></div>
      <div className="ac-open">
        <button className="ac-chip" onClick={() => inv("open_accounts_page", null, { target: "control" })}>Панель управления</button>
        <button className="ac-chip" onClick={() => inv("open_accounts_page", null, { target: "netplwiz" })}>netplwiz</button>
        <button className="ac-chip" onClick={() => inv("open_accounts_page", null, { target: "settings" })}>Параметры</button>
        <button className="ac-chip" onClick={load}>Обновить</button>
      </div>

      {list.length === 0 && <div className="ac-desc">Список недоступен в этой среде.</div>}

      {list.map((a) => (
        <div className="ac-item" key={a.name}>
          <div className="ac-top">
            {a.name}
            <span className={`ac-tag ${a.enabled ? "" : "off"}`}>{a.enabled ? "вкл" : "выкл"}</span>
            {a.isAdmin && <span className="ac-tag adm">админ</span>}
            {a.protected && <span className="ac-tag lock">защищена</span>}
          </div>
          <div className="ac-desc">{a.description || "Без описания"} • {a.source}</div>

          {edit && edit.name === a.name && (
            <>
              <input className="ac-input" type={edit.field === "pw" ? "password" : "text"}
                value={edit.value} placeholder={edit.field === "rename" ? "Новое имя" : edit.field === "desc" ? "Описание" : "Новый пароль (≥8)"}
                onChange={(e) => setEdit({ ...edit, value: e.target.value })} />
              <div className="ac-actions">
                <button className="ac-btn" disabled={busy} onClick={submitEdit}>Сохранить</button>
                <button className="ac-btn" onClick={() => setEdit(null)}>Отмена</button>
              </div>
            </>
          )}

          {!edit && (
            <div className="ac-actions">
              <button className="ac-btn" disabled={busy || a.protected}
                onClick={() => run("account_set_enabled", { name: a.name, enabled: !a.enabled })}>
                {a.enabled ? "Отключить" : "Включить"}
              </button>
              <button className="ac-btn" disabled={busy || a.protected}
                onClick={() => run("account_set_admin", { name: a.name, makeAdmin: !a.isAdmin })}>
                {a.isAdmin ? "Убрать админа" : "Сделать админом"}
              </button>
              <button className="ac-btn" disabled={busy || a.protected}
                onClick={() => setEdit({ name: a.name, field: "rename", value: a.name })}>Имя</button>
              <button className="ac-btn" disabled={busy || a.protected}
                onClick={() => setEdit({ name: a.name, field: "desc", value: a.description })}>Описание</button>
              <button className="ac-btn" disabled={busy || a.protected}
                onClick={() => setEdit({ name: a.name, field: "pw", value: "" })}>Пароль</button>
              <button className="ac-btn danger" disabled={busy || a.protected}
                onClick={() => setDel(a.name)}>Удалить</button>
            </div>
          )}
        </div>
      ))}

      {msg && <div className="ac-msg">{msg}</div>}

      {del && (
        <>
          <div className="ac-scrim" onClick={() => setDel(null)} />
          <div className="ac-modal">
            <h4>Удалить учётную запись «{del}»?</h4>
            <p>
              Будет удалена только учётная запись. Профиль и файлы пользователя сохраняются на диске.
              Действие необратимо для входа под этой учётной записью.
            </p>
            <div className="ac-actions">
              <button className="ac-btn" onClick={() => setDel(null)}>Отмена</button>
              <button className="ac-btn danger" disabled={busy}
                onClick={async () => { await run("account_delete", { name: del }); setDel(null); }}>
                Подтверждаю удаление
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
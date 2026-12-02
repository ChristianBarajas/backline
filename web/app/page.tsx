'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AudioLines, BrainCircuit, CalendarDays, Compass, Mail, Music2, Send, Plus, Pencil, Trash2 } from 'lucide-react';

type Profile = { name: string; location: string; genre: string; spotify_url: string; instagram_url: string; monthly_listeners: number | null; instagram_followers: number | null };
type Artist = Profile & { id: string; created_at: string };
type Result = { model: string; analysis: string; research_enabled: boolean; artist_profile?: Artist | null };
const API = 'http://127.0.0.1:8000';
const empty: Profile = { name: '', location: '', genre: '', spotify_url: '', instagram_url: '', monthly_listeners: null, instagram_followers: null };
const input = 'mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-zinc-400';
const secondary = 'rounded-lg border border-zinc-700 px-3 py-2 text-sm hover:bg-zinc-800 disabled:opacity-50';
async function request(path: string, method = 'GET', body?: unknown) {
  const res = await fetch(API + path, { method, ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  const data = await res.json();
  if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : `Request failed (${res.status}). Check your input.`);
  return data;
}
const message = (e: unknown) => e instanceof Error ? e.message : 'Unable to connect to Backline.';

export default function Home() {
  const [artists, setArtists] = useState<Artist[]>([]);
  const [selected, setSelected] = useState('');
  const [artist, setArtist] = useState('Lammasu');
  const [location, setLocation] = useState('Orange County, CA');
  const [genre, setGenre] = useState('Hardcore / Death Metal');
  const [goal, setGoal] = useState('Find compatible hardcore bands and venues for a weekend show next month.');
  const [draft, setDraft] = useState<Profile>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [artistError, setArtistError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  function choose(a: Artist) { setSelected(a.id); setArtist(a.name); setLocation(a.location); setGenre(a.genre); setResult(null); }
  async function refresh() { const data = await request('/artists'); const rows = data.artists as Artist[]; setArtists(rows); return rows; }
  useEffect(() => {
    let active = true;
    request('/artists').then(data => {
      if (!active) return;
      const rows = data.artists as Artist[]; setArtists(rows);
      const first = rows.find(a => a.name.toLowerCase() === 'lammasu') || rows[0];
      if (first) choose(first);
    }).catch(e => { if (active) setArtistError(message(e)); }).finally(() => { if (active) setListLoading(false); });
    return () => { active = false; };
  }, []);
  function openForm(a?: Artist) {
    setArtistError(''); setNotice(''); setEditing(a?.id || null);
    setDraft(a ? { name: a.name, location: a.location, genre: a.genre, spotify_url: a.spotify_url, instagram_url: a.instagram_url, monthly_listeners: a.monthly_listeners, instagram_followers: a.instagram_followers } : { ...empty });
    setFormOpen(true);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setArtistError(''); setNotice('');
    try {
      const data = await request(editing ? `/artists/${editing}` : '/artists', editing ? 'PUT' : 'POST', draft);
      setFormOpen(false); setNotice(editing ? 'Artist updated.' : 'Artist created.');
      const rows = await refresh(); const saved = rows.find(a => a.id === data.artist_id); if (saved) choose(saved);
    } catch (e) { setArtistError(message(e)); } finally { setBusy(false); }
  }
  async function remove(a: Artist) {
    if (!window.confirm(`Delete ${a.name}'s saved profile?`)) return;
    setBusy(true); setArtistError(''); setNotice('');
    try { await request(`/artists/${a.id}`, 'DELETE'); if (selected === a.id) { setSelected(''); setResult(null); } if (editing === a.id) setFormOpen(false); setNotice('Artist deleted.'); await refresh(); }
    catch (e) { setArtistError(message(e)); } finally { setBusy(false); }
  }
  async function analyze(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setLoading(true); setError(''); setResult(null);
    try { setResult(await request('/agent/analyze', 'POST', { artist, location, genre, goal })); }
    catch (e) { setError(message(e)); } finally { setLoading(false); }
  }
  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <header className="border-b border-zinc-800 px-6 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><div className="flex items-center gap-3 font-bold tracking-widest"><AudioLines /> BACKLINE</div><span className="text-xs text-zinc-500">EARLY DEVELOPMENT · v0.4</span></div></header>
      <main className="mx-auto grid max-w-6xl gap-8 px-6 py-12 lg:grid-cols-[1.2fr_0.8fr]">
        <section>
          <span className="text-xs font-semibold tracking-[.25em] text-zinc-500">YOUR AI BOOKING WORKSPACE</span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">Better shows.<br/><span className="text-zinc-500">Less busywork.</span></h1>
          <p className="mt-5 max-w-xl leading-7 text-zinc-400">Your personal AI booking assistant. Explore opportunities, plan shows, and build connections in your music scene.</p>
          <div className="mt-8 grid grid-cols-2 gap-3">{[{Icon:Compass,label:'Venue research'},{Icon:Music2,label:'Band discovery'},{Icon:Mail,label:'Outreach tracking'},{Icon:CalendarDays,label:'Date coordination'}].map(({Icon,label})=><div key={label} className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-300"><Icon size={18}/><div>{label}<div className="text-xs text-zinc-500">Planned</div></div></div>)}</div>
          <div className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Artist management</h2><p className="mt-1 text-sm text-zinc-400">Your saved bands and booking profiles.</p></div><button disabled={busy} onClick={()=>openForm()} className={secondary}><span className="flex items-center gap-2"><Plus size={16}/> Add artist</span></button></div>
            {artistError && <p role="alert" className="mt-4 text-sm text-red-400">{artistError}</p>}
            {notice && <p role="status" className="mt-4 text-sm text-zinc-300">{notice}</p>}
            {listLoading && <p className="mt-5 text-sm text-zinc-500">Loading artists...</p>}
            {!listLoading && !artists.length && <p className="mt-5 text-sm text-zinc-500">No saved artists loaded. Add a profile or check the backend connection.</p>}
            <div className="mt-5 space-y-3">{artists.map(a=><article key={a.id} className={`rounded-xl border p-4 ${selected===a.id?'border-zinc-400':'border-zinc-800'} bg-zinc-950`}><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{a.name}</h3><p className="mt-1 text-xs text-zinc-400">{a.location} · {a.genre}</p></div><div className="flex gap-2"><button disabled={busy||loading} onClick={()=>choose(a)} className={secondary}>{selected===a.id?'Selected':'Use artist'}</button><button disabled={busy} aria-label={`Edit ${a.name}`} onClick={()=>openForm(a)} className={secondary}><Pencil size={15}/></button><button disabled={busy||loading} aria-label={`Delete ${a.name}`} onClick={()=>remove(a)} className={secondary}><Trash2 size={15}/></button></div></div><div className="mt-4 grid grid-cols-2 gap-3 text-xs text-zinc-400"><div>Monthly listeners<p className="mt-1 text-base text-white">{a.monthly_listeners?.toLocaleString() ?? 'Unknown'}</p></div><div>Instagram followers<p className="mt-1 text-base text-white">{a.instagram_followers?.toLocaleString() ?? 'Unknown'}</p></div></div><p className="mt-3 text-xs text-zinc-500">Artist-provided information · Not independently verified</p></article>)}</div>
            {formOpen && <form onSubmit={save} className="mt-6 space-y-4 border-t border-zinc-800 pt-5"><h3 className="font-semibold">{editing?'Edit artist':'New artist'}</h3>{([{key:'name',label:'Artist name',max:120},{key:'location',label:'Location',max:160},{key:'genre',label:'Genre',max:120},{key:'spotify_url',label:'Spotify URL',max:500},{key:'instagram_url',label:'Instagram URL',max:500}] as const).map(f=><label key={f.key} className="block text-sm text-zinc-300">{f.label}<input className={input} required={f.key==='name'||f.key==='location'||f.key==='genre'} maxLength={f.max} value={draft[f.key]} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value}))}/></label>)}<div className="grid gap-4 sm:grid-cols-2">{([{key:'monthly_listeners',label:'Monthly listeners'},{key:'instagram_followers',label:'Instagram followers'}] as const).map(f=><label key={f.key} className="block text-sm text-zinc-300">{f.label}<input type="number" min={0} step={1} className={input} placeholder="Unknown" value={draft[f.key]??''} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value===''?null:Number(e.target.value)}))}/></label>)}</div><div className="flex gap-3"><button disabled={busy} className="rounded-lg bg-white px-4 py-2 font-semibold text-zinc-950 disabled:opacity-50" type="submit">{busy?'Saving...':'Save artist'}</button><button disabled={busy} type="button" className={secondary} onClick={()=>setFormOpen(false)}>Cancel</button></div></form>}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-xl border border-zinc-800 p-4"><BrainCircuit size={21}/><div><p className="text-sm font-medium">Local AI integration</p><p className="mt-1 text-xs text-zinc-500">Powered by Ollama and Qwen3 1.7B. No paid AI API required.</p></div></div>
        </section>
        <section className="self-start rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-2xl"><div className="flex items-center gap-2"><BrainCircuit size={21}/><h2 className="text-xl font-semibold">AI booking assistant</h2></div><p className="mt-2 text-sm text-zinc-400">Select an artist and describe your booking goal.</p>
          <form onSubmit={analyze} className="mt-7 space-y-5"><label className="block text-sm text-zinc-300">Saved artist<select className={input} value={selected} disabled={loading} onChange={e=>{const a=artists.find(a=>a.id===e.target.value);if(a)choose(a);else setSelected('');}}><option value="">Manual entry</option>{artists.map(a=><option key={a.id} value={a.id}>{a.name} — {a.location}</option>)}</select></label>
          <label className="block text-sm text-zinc-300">Artist<input className={input} required maxLength={120} value={artist} readOnly={!!selected} onChange={e=>setArtist(e.target.value)}/></label><label className="block text-sm text-zinc-300">Location<input className={input} required maxLength={160} value={location} readOnly={!!selected} onChange={e=>setLocation(e.target.value)}/></label><label className="block text-sm text-zinc-300">Genre<input className={input} required maxLength={120} value={genre} readOnly={!!selected} onChange={e=>setGenre(e.target.value)}/></label><label className="block text-sm text-zinc-300">Booking goal<textarea className={input} required maxLength={2000} rows={4} value={goal} onChange={e=>setGoal(e.target.value)}/></label><button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 font-semibold text-zinc-950 disabled:opacity-60"><Send size={17}/>{loading?'AI is analyzing...':'Analyze booking opportunity'}</button></form>
          {error && <p role="alert" className="mt-5 text-sm text-red-400">{error}</p>}{result && <div className="mt-6 rounded-xl border border-zinc-700 bg-zinc-950 p-5"><h3 className="font-semibold">Analysis complete</h3><p className="mt-2 text-xs text-zinc-400">{result.model} · {result.artist_profile ? `Saved profile matched: ${result.artist_profile.name}` : 'No saved profile matched'}</p><div className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-zinc-300">{result.analysis}</div></div>}
          <p className="mt-5 text-xs leading-5 text-zinc-500">AI planning only. Live research, verified contacts, and venue availability are not connected yet.</p>
        </section>
      </main>
    </div>
  );
}

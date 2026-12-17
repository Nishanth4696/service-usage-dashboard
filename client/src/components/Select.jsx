import { useEffect, useId, useRef, useState } from 'react';

// Themed dropdown (native <select> popups can't be styled). Keyboard: ↑ ↓ Home End Enter Esc.
export default function Select({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const id = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const close = (e) => !root.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const show = () => { setActive(Math.max(0, options.indexOf(current))); setOpen(true); };
  const choose = (o) => { onChange(o.value); setOpen(false); };
  const onKey = (e) => {
    const k = e.key;
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); return show(); }
    if (!open) return;
    if (k === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => { const n = Math.max(0, Math.min(options.length - 1, i + (k === 'ArrowDown' ? 1 : -1))); document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' }); return n; });
    }
    else if (k === 'Home' || k === 'End') {
      e.preventDefault();
      const n = k === 'Home' ? 0 : options.length - 1;
      setActive(n); document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' });
    }
    else if (k === 'Enter' || (k === ' ' && Date.now() - typed.current.at > 700)) { e.preventDefault(); choose(options[active]); }
    else if (k === 'Tab') setOpen(false);
    else if (k.length === 1) { // type-ahead: jump to the first option starting with what was typed
      const now = Date.now(), t = typed.current;
      t.text = (now - t.at < 700 ? t.text : '') + k.toLowerCase(); t.at = now;
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (i >= 0) { setActive(i); document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' }); }
    }
  };

  return (
    <div className={'field select' + (open ? ' open' : '')} ref={root}>
      <span id={id + 'l'}>{label}</span>
      <button type="button" className="select-trigger" aria-haspopup="listbox" aria-expanded={open} aria-controls={id + 'list'}
        aria-labelledby={`${id}l ${id}v`} aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span id={id + 'v'}>{current.label}</span>
      </button>
      {open && (
        <ul className="menu" id={id + 'list'} role="listbox" aria-labelledby={id + 'l'}>
          {options.map((o, i) => (
            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value}
              className={i === active ? 'active' : ''} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); choose(o); }}>
              {o.label}
              {o.value === value && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

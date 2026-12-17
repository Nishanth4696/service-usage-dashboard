import { useEffect, useId, useRef, useState } from 'react';

// Themed dropdown (native <select> popups can't be styled). Keyboard: ↑ ↓ Home End Enter Esc.
export default function Select({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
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
    else if (k === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (k === 'Home') { e.preventDefault(); setActive(0); }
    else if (k === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(options[active]); }
    else if (k === 'Tab') setOpen(false);
  };

  return (
    <div className={'field select' + (open ? ' open' : '')} ref={root}>
      <span id={id + 'l'}>{label}</span>
      <button type="button" className="select-trigger" aria-haspopup="listbox" aria-expanded={open}
        aria-labelledby={`${id}l ${id}v`} aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span id={id + 'v'}>{current.label}</span>
      </button>
      {open && (
        <ul className="menu" role="listbox" aria-labelledby={id + 'l'}>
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

import { useEffect, useRef, useState } from 'react';
import styles from './FilterSelect.module.css';

export default function FilterSelect({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listId = `filter-options-${label.toLowerCase().replace(/\s+/g, '-')}`;
  const selectedIndex = Math.max(0, options.indexOf(value));

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    optionRefs.current[activeIndex]?.focus();
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open, activeIndex]);

  const openAt = (index) => {
    setActiveIndex(index);
    setOpen(true);
  };

  const choose = (option) => {
    onChange(option);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleOptionKeyDown = (event, index) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = (index + step + options.length) % options.length;
      setActiveIndex(next);
      optionRefs.current[next]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : options.length - 1;
      setActiveIndex(next);
      optionRefs.current[next]?.focus();
    } else if (event.key === 'Escape') {
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(options[index]);
    }
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <span className={styles.label}>{label}</span>
      <button
        ref={triggerRef}
        className={styles.trigger}
        type="button"
        aria-label={`${label}: ${value}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? setOpen(false) : openAt(selectedIndex))}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            openAt((selectedIndex + step + options.length) % options.length);
          }
        }}
      >
        <span>{value}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" /></svg>
      </button>
      {open ? (
        <div className={styles.menu} id={listId} role="listbox" aria-label={label}>
          {options.map((option, index) => (
            <button
              className={option === value ? styles.optionSelected : styles.option}
              key={option}
              type="button"
              role="option"
              aria-selected={option === value}
              tabIndex={-1}
              ref={(node) => { optionRefs.current[index] = node; }}
              onFocus={() => setActiveIndex(index)}
              onClick={() => choose(option)}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
            >
              {option}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

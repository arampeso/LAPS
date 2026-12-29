const PATHS = {
  view: 'M3 4h18v16H3ZM3 9h18M9 9v11',
  company: 'M4 21V5l9-2v18M13 9h7v12M2 21h20M7.5 8.5h2M7.5 12.5h2M7.5 16.5h2M16 13h1.5M16 17h1.5',
  knowledge: 'M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2Zm0 0v14',
  settings:
    'M10.2 3h3.6l.5 2.6 1.8 1 2.5-.9 1.8 3.1-2 1.8v2l2 1.8-1.8 3.1-2.5-.9-1.8 1-.5 2.6h-3.6l-.5-2.6-1.8-1-2.5.9-1.8-3.1 2-1.8v-2l-2-1.8 1.8-3.1 2.5.9 1.8-1L10.2 3ZM12 14.8a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  logout: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  delete: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  add: 'M12 5v14M5 12h14',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20.5 14A8.5 8.5 0 0 1 10 3.5a8.5 8.5 0 1 0 10.5 10.5Z',
  send: 'M12 19V5M6 11l6-6 6 6',
}

/** Only decoration, so the text or label next to it has to say what it means. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

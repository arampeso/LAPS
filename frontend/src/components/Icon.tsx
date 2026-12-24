const PATHS = {
  team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6.5 9a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6',
  company: 'M4 21V5l9-2v18M13 9h7v12M2 21h20M7.5 8.5h2M7.5 12.5h2M7.5 16.5h2M16 13h1.5M16 17h1.5',
  knowledge: 'M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2Zm0 0v14',
  settings:
    'M10.2 3h3.6l.5 2.6 1.8 1 2.5-.9 1.8 3.1-2 1.8v2l2 1.8-1.8 3.1-2.5-.9-1.8 1-.5 2.6h-3.6l-.5-2.6-1.8-1-2.5.9-1.8-3.1 2-1.8v-2l-2-1.8 1.8-3.1 2.5.9 1.8-1L10.2 3ZM12 14.8a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  logout: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  delete: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  add: 'M12 5v14M5 12h14',
}

/** Only decoration, so the text or label next to it has to say what it means. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

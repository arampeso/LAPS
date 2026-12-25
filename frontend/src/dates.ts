const MOMENT = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

export function formatMoment(moment: string): string {
  return MOMENT.format(new Date(moment)).replace(',', ' um')
}

/** The local time in the form a date field needs. Sweden writes dates that way. */
export function toField(moment: string | Date): string {
  return new Date(moment).toLocaleString('sv-SE').slice(0, 16).replace(' ', 'T')
}

/** The opposite: the same moment with a time zone. */
export function fromField(value: string): string {
  return new Date(value).toISOString()
}

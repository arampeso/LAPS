/**
 * @file PlattformHilfe.tsx
 * @brief Einheitlicher Hilfeknopf für die Plattformen.
 */
interface Eigenschaften {
  name: string
  ziel: string
  offen: boolean
  umschalten: () => void
}

/**
 * @brief Verknüpft das Fragezeichen mit dem zugehörigen Hilfetext.
 * @param eigenschaften Plattformname, Text-ID, Sichtbarkeit und Umschaltfunktion.
 * @return Beschrifteter Knopf für die Hilfe.
 */
export function PlattformHilfe(eigenschaften: Eigenschaften) {
  const { name, ziel, offen, umschalten } = eigenschaften
  return (
    <button
      type="button"
      className="plattform-hilfe"
      aria-label={`Hilfe zu ${name}`}
      aria-expanded={offen}
      aria-controls={ziel}
      onClick={umschalten}
    >
      ?
    </button>
  )
}

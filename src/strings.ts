// The UI strings shipped with the app, by Locale. An Adopter overrides any of them, or translates them all for a
// Locale that is not shipped, in the Configuration (i18n/<locale>.yml). No UI or i18n library is imported here, so the
// Configuration check can use it.

export interface UiStrings {
  [key: string]: string | UiStrings;
}

export const SHIPPED_STRINGS = {
  en: {
    board: {
      label: "Your Board, from least to most important",
      least: "Least important",
      most: "Most important",
      moves: "Moves",
      moved: "{{title}} moved to position {{position}} of {{count}}.",
      instructions:
        "Drag the card, or press the up and down arrows to move it: up makes it more important. Home or End sends it to an end. Drag it sideways, or press the left and right arrows, to say whether it is met: right is met, left is not met, the centre is neither. Press Enter to flip it.",
      met: "{{title}} is met.",
      unmet: "{{title}} is not met.",
      centred: "{{title}} is back in the centre: neither met nor unmet.",
      pickedUp: "Picked up {{title}}.",
      cancelled: "{{title}} was put back.",
    },
    fulfilment: {
      met: "Met",
      unmet: "Unmet",
    },
    summary: {
      label: "Summary",
      most: "Most motivating",
      least: "Least motivating",
      empty:
        "Move the cards until the order feels right: what motivates you most and least will appear here. Drag a card to the right if it is met, or to the left if it is not; in the centre it is neither.",
    },
    person: {
      name: "Your name",
      locale: "Language",
    },
    share: {
      copy: "Copy link",
      copied: "Link copied",
      failed: "Copy the address from the address bar",
    },
    notice: {
      label: "About this link",
      ignored: "Ignored from the link: {{list}}.",
      added: "Added at the end: {{list}}.",
      locale: 'The language "{{locale}}" is not available, so the default one is used.',
      parameters: "Unknown parts of the link were ignored: {{list}}.",
      fulfilmentIgnored: "Ignored from met and unmet: {{list}}.",
      fulfilmentBoth: "Listed as both met and unmet, so neither: {{list}}.",
      dismiss: "Dismiss",
    },
  },
  es: {
    board: {
      label: "Tu tablero, de menos a más importante",
      least: "Menos importante",
      most: "Más importante",
      moves: "Movimientos",
      moved: "{{title}} se ha movido a la posición {{position}} de {{count}}.",
      instructions:
        "Arrastra la carta, o pulsa las flechas arriba y abajo para moverla: arriba la hace más importante. Inicio o Fin la llevan a un extremo. Arrástrala hacia los lados, o pulsa las flechas izquierda y derecha, para indicar si se cumple: a la derecha se cumple, a la izquierda no se cumple y en el centro, ni lo uno ni lo otro. Pulsa Intro para darle la vuelta.",
      met: "{{title}} se cumple.",
      unmet: "{{title}} no se cumple.",
      centred: "{{title}} ha vuelto al centro: ni se cumple ni deja de cumplirse.",
      pickedUp: "Has cogido {{title}}.",
      cancelled: "{{title}} ha vuelto a su sitio.",
    },
    fulfilment: {
      met: "Se cumple",
      unmet: "No se cumple",
    },
    summary: {
      label: "Resumen",
      most: "Lo que más te motiva",
      least: "Lo que menos te motiva",
      empty:
        "Mueve las cartas hasta que el orden te convenza: aquí aparecerá lo que más y lo que menos te motiva. Arrastra una carta a la derecha si se cumple o a la izquierda si no se cumple; en el centro, ni lo uno ni lo otro.",
    },
    person: {
      name: "Tu nombre",
      locale: "Idioma",
    },
    share: {
      copy: "Copiar enlace",
      copied: "Enlace copiado",
      failed: "Copia la dirección de la barra de direcciones",
    },
    notice: {
      label: "Sobre este enlace",
      ignored: "Se ha ignorado del enlace: {{list}}.",
      added: "Se ha añadido al final: {{list}}.",
      locale: 'El idioma "{{locale}}" no está disponible, así que se usa el idioma predeterminado.',
      parameters: "Se han ignorado partes desconocidas del enlace: {{list}}.",
      fulfilmentIgnored: "Se ha ignorado de lo que se cumple y lo que no: {{list}}.",
      fulfilmentBoth: "Aparece a la vez como cumplido y no cumplido, así que no cuenta como ninguno: {{list}}.",
      dismiss: "Cerrar",
    },
  },
} satisfies Record<string, UiStrings>;

export const SHIPPED_LOCALE = "en";

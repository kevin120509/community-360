// Etiquetas de presentación; los códigos originales se usan en consultas y exportaciones.
const topicLabels: Record<string, string> = {
  arte_comisiones: 'Arte y comisiones',
  reglas_moderacion: 'Reglas de moderación',
  videojuegos: 'Videojuegos',
  eventos_convenciones: 'Eventos y convenciones',
  seguridad_privacidad: 'Seguridad y privacidad',
  fursuits: 'Fursuits',
  musica: 'Música',
  memes_humor: 'Memes y humor',
}

export function formatTopic(value: string): string {
  return topicLabels[value] ?? value
}

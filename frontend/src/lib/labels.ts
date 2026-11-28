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

// Motivos de rechazo del ETL -> texto claro para la sección Calidad de datos.
const motivoLabels: Record<string, string> = {
  'id_usuario inexistente en el padrón': 'El usuario de la interacción no existe en el padrón',
}

export function formatMotivo(value: string): string {
  return motivoLabels[value] ?? value
}

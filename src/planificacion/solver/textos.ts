// Nombres en castellano de las restricciones del planificador, para explicar una propuesta a quien la revisa.
export const TEXTO_RESTRICCION: Record<string, { nombre: string; ayuda: string }> = {
  turno_sin_cubrir: { nombre: "Turnos sin cubrir", ayuda: "Ninguna persona puede hacerlo sin romper una regla dura." },
  solapamiento: { nombre: "Turnos solapados", ayuda: "Una persona no puede estar en dos turnos a la vez." },
  descanso_entre_jornadas: { nombre: "Descanso entre jornadas", ayuda: "Respeta el descanso mínimo entre dos jornadas de la política vigente." },
  pausa_misma_jornada: { nombre: "Pausa en la misma jornada", ayuda: "Respeta la pausa mínima entre dos turnos del mismo día." },
  jornada_maxima: { nombre: "Jornada máxima", ayuda: "No supera las horas máximas de un día." },
  no_disponible: { nombre: "Ausencia o no disponible", ayuda: "No se asigna a quien tiene una ausencia o ha marcado que no está disponible." },
  competencia_puesto: { nombre: "Competencia de puesto", ayuda: "Solo se asigna a quien tiene marcado el puesto del turno." },
  horas_de_contrato: { nombre: "Horas de contrato", ayuda: "Acerca las horas de la semana a las del contrato (pasarse pesa el doble)." },
  dia_a_evitar: { nombre: "Día que prefiere evitar", ayuda: "Evita los días que la persona prefiere no trabajar." },
  dia_preferido: { nombre: "Día que prefiere", ayuda: "Premia los días que la persona prefiere trabajar." },
  dias_consecutivos: { nombre: "Días seguidos", ayuda: "Evita más de seis días seguidos de trabajo." },
  equilibrio_de_carga: { nombre: "Equilibrio de carga", ayuda: "Reparte las horas de forma pareja entre las personas." },
};

export const textoRestriccion = (k: string): string => TEXTO_RESTRICCION[k]?.nombre ?? k;

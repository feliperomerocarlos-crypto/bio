// Fuente común para la herramienta buscar_guia y el catálogo del HTML.
export const services = [
  { id: 'MDA-01', version: 1, titulo: 'Atención de solicitudes', palabras: 'soporte ticket protocolo servicio',
    responsable: 'Agente de la mesa y responsable asignado',
    pasos: ['Registrar la solicitud y conservar el código privado.', 'Revisar la respuesta del agente y probar los pasos.', 'Confirmar la solución o indicar que el problema continúa para escalarlo.'],
    cierre: 'Confirmación del solicitante o verificación documentada del docente.' },
  { id: 'SEG-01', version: 1, titulo: 'Revisar una alerta de Dependabot', palabras: 'seguridad vulnerabilidad dependencia alerta github riesgo',
    responsable: 'Docente y responsable de la revisión',
    pasos: ['Abrir Alertas de seguridad con acceso docente.', 'Consultar el aviso en GitHub y asignar responsable según la gravedad y el impacto en BioVolt.', 'Revisar la actualización en una rama y ejecutar las pruebas del proyecto.'],
    cierre: 'Cuando GitHub ya no marque la alerta como abierta, el responsable registra la evidencia y verifica el cierre.' },
  { id: 'MAN-01', version: 1, titulo: 'Programar mantenimiento preventivo', palabras: 'preventivo equipo orden programar calendario inspección',
    responsable: 'Responsable de mantenimiento asignado por el docente',
    pasos: ['En Plantas, abrir Órdenes de mantenimiento con acceso docente.', 'Elegir el equipo, el tipo Preventivo, la fecha, el responsable y el trabajo previsto.', 'Al iniciar la intervención, pasar la orden a En curso.'],
    cierre: 'Registrar qué se hizo y cómo se verificó el equipo.' },
  { id: 'MAN-02', version: 1, titulo: 'Atender una falla de equipo', palabras: 'correctivo falla avería reparar orden mantenimiento ticket',
    responsable: 'Responsable de mantenimiento asignado por el docente',
    pasos: ['Registrar la falla en la mesa y dejar que el agente atienda la solicitud.', 'Desde Gestión docente del ticket, abrir una orden correctiva vinculada.', 'Asignar el equipo y registrar la intervención y su verificación.'],
    cierre: 'Cerrar la orden tras verificar el equipo. El ticket conserva su propio proceso de confirmación.' },
];
export function procedureText(s) {
  return s.pasos.map((paso,i)=>(i+1)+'. '+paso).join(' ')+' Responsable: '+s.responsable+'. Cierre: '+s.cierre;
}

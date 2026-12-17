// Textos legales del sitio. Los datos del titular salen de src/datos/entidad.json: un campo vacío no
// aparece en la página y no se escribe texto de relleno en su lugar. Versión 1.0 del 17 de diciembre
// de 2026. Los textos son prudentes y no afirman cumplimiento de ninguna norma concreta.
export type EntidadLegal = Record<"razonSocial" | "nombreComercial" | "idFiscal" | "domicilio" | "registro" | "correoContacto" | "correoPrivacidad" | "representante" | "leyAplicable", string>;
export type Seccion = { h: string; p: string[]; lista?: string[]; datos?: { etiqueta: string; valor: string }[] };

const lleno = (v: string) => v.trim() !== "";

function datosTitular(e: EntidadLegal): { etiqueta: string; valor: string }[] {
  const t: { etiqueta: string; valor: string }[] = [];
  if (lleno(e.razonSocial)) t.push({ etiqueta: "Denominación social", valor: e.razonSocial });
  if (lleno(e.idFiscal)) t.push({ etiqueta: "Identificación fiscal", valor: e.idFiscal });
  if (lleno(e.domicilio)) t.push({ etiqueta: "Domicilio", valor: e.domicilio });
  if (lleno(e.registro)) t.push({ etiqueta: "Datos registrales", valor: e.registro });
  if (lleno(e.representante)) t.push({ etiqueta: "Representante", valor: e.representante });
  if (lleno(e.correoContacto)) t.push({ etiqueta: "Correo de contacto", valor: e.correoContacto });
  return t;
}

export function crearLegal(e: EntidadLegal): Record<string, Seccion[]> {
  const titular = e.razonSocial || e.nombreComercial;
  const correoPriv = e.correoPrivacidad || e.correoContacto;
  return {
  "aviso-legal": [
    { h: "Titular del sitio", p: [`Este sitio web, kantenops.com, es de ${titular}, que ofrece la aplicación ${e.nombreComercial}.`], datos: datosTitular(e) },
    { h: "Objeto", p: ["El sitio presenta la aplicación, sus planes y sus precios, y permite solicitar una demo. La contratación y el uso de la aplicación se rigen por los términos del servicio."] },
    { h: "Contenido y precios", p: ["Las pantallas que se muestran son capturas de la aplicación con datos ficticios. Los precios publicados son por trabajador activo y mes, sin IVA, y los complementos son orientativos hasta su contratación. Lo publicado es informativo y no constituye asesoramiento laboral, fiscal ni jurídico."] },
    { h: "Propiedad intelectual", p: [`El nombre ${e.nombreComercial}, su logotipo, los textos, las ilustraciones y las capturas pertenecen a ${titular} o se usan con permiso. No se pueden reproducir ni distribuir con fines comerciales sin autorización por escrito.`, "Los nombres de otros programas que aparecen en la comparativa de precios pertenecen a sus titulares y se citan solo para informar."] },
    { h: "Comparativa de precios", p: ["La comparativa reúne precios que cada proveedor publica en su web, con la fuente y la fecha de consulta. Los proveedores pueden cambiar sus precios en cualquier momento. Si detectas un dato desactualizado, escríbenos y lo corregimos."] },
    { h: "Responsabilidad", p: ["Procuramos que la información del sitio sea exacta y esté al día, pero no podemos asegurar que no contenga errores ni que esté disponible sin interrupciones. Los enlaces a otros sitios se ofrecen como referencia y no respondemos de su contenido."] },
    ...(lleno(e.leyAplicable) ? [{ h: "Ley aplicable", p: [e.leyAplicable] }] : []),
  ],
  privacidad: [
    { h: "Responsable", p: [`El responsable del tratamiento de los datos que se recogen en este sitio web es ${titular}.`], datos: datosTitular(e) },
    { h: "Qué datos trata este sitio", p: ["Al navegar, el sitio no guarda datos tuyos: no instala cookies, no usa herramientas de analítica ni carga recursos de otros dominios.", "El formulario de solicitud de demo se comprueba en tu navegador y no envía nada por internet. Al terminar, se abre tu programa de correo con un mensaje ya redactado que tú decides enviar. Solo si lo envías recibimos tu nombre, tu correo profesional, el nombre de tu empresa, el sector, el número de trabajadores y el mensaje opcional que escribas."] },
    { h: "Para qué los usamos y en qué base", p: ["Usamos esos datos para responder a tu solicitud y, si lo pides, para prepararte una propuesta. La base es tu consentimiento al enviar el mensaje y, después, las medidas que tú pidas antes de contratar."] },
    { h: "Cuánto tiempo los conservamos", p: ["Conservamos la solicitud mientras dure la conversación contigo y el tiempo necesario para atender posibles reclamaciones. Si contratas, los datos pasan a la relación contractual."] },
    { h: "A quién se comunican", p: ["No vendemos ni cedemos tus datos. Pueden acceder a ellos los proveedores que nos prestan servicios de correo y alojamiento, que actúan por nuestra cuenta y con las garantías que exige la normativa."] },
    { h: "Datos técnicos del alojamiento", p: ["El proveedor que aloja este sitio puede registrar datos técnicos de conexión, como la dirección IP, por motivos de seguridad y funcionamiento."] },
    { h: "Tus derechos", p: ["Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación y la portabilidad de tus datos, y retirar tu consentimiento cuando quieras.", lleno(correoPriv) ? `Escríbenos a ${correoPriv}.` : "Puedes ejercerlos escribiendo a la dirección de contacto del titular.", "Si crees que no hemos atendido bien tu petición, puedes reclamar ante la autoridad de protección de datos de tu país."] },
    { h: "La aplicación", p: [`Cuando una empresa usa la aplicación, esa empresa es la responsable del tratamiento de los datos de sus trabajadores y decide cuáles trata y para qué. ${e.nombreComercial} los trata por su cuenta y siguiendo sus instrucciones. Los trabajadores deben dirigir a su empresa las peticiones sobre sus datos de trabajo.`] },
  ],
  terminos: [
    { h: "Qué es el servicio", p: [`${e.nombreComercial} es una herramienta de software para registrar presencia y trabajo de campo, planificar turnos, gestionar ausencias, preparar datos de nómina y documentar visitas, rondas y activos. ${titular} presta la herramienta y es proveedor de tecnología. No presta servicios laborales ni de asesoría.`] },
    { h: "Quién es responsable de qué", p: ["La empresa cliente es la única responsable de sus obligaciones laborales, fiscales y de protección de datos, entre ellas la contratación, las suplencias, los pases temporales que emita, los horarios y los registros que exige la ley. Los avisos de la aplicación sobre descansos o convenios son orientativos y no certifican el cumplimiento de ninguna norma.", "Los registros de la aplicación son un apoyo para la empresa. No garantizamos que un tribunal, la Inspección u otra autoridad los acepte como prueba."] },
    { h: "Cuenta y uso aceptable", p: ["Quien da de alta la empresa declara que puede obligarla y se compromete a dar datos veraces. Las cuentas son personales. No se puede usar la aplicación para fines ilegales, para eludir controles de seguridad, para acceder a datos de otras empresas ni para tratar datos de personas sin una base legal que lo permita."] },
    { h: "Planes, precios y pagos", p: ["Los precios son por trabajador activo y mes, sin IVA, y se muestran en la página de precios. Un trabajador activo es una persona dada de alta que no está de baja.", "El plan Gratis admite hasta 5 trabajadores activos y 1 centro. Las fotos de fichaje se conservan 90 días.", "La modalidad mensual tiene una permanencia de 6 meses en los planes Esencial y Profesional y de 12 meses en el plan Completo. La modalidad anual se paga por adelantado y equivale a diez meses de cada doce. La trienal se paga en un único pago con un 25 % de descuento sobre doce meses.", "Cada plan tiene una facturación mínima mensual. Los complementos se contratan aparte, a los precios vigentes en el momento de contratarlos. La instalación guiada va incluida con la modalidad anual, y las instalaciones guiada y completa van incluidas con la trienal; en la modalidad mensual no hay instalación de pago. Las instalaciones que no estén incluidas se contratan aparte a los precios vigentes."] },
    { h: "Cambios de precios", p: ["Podemos cambiar los precios y los planes. Los cambios no afectan al periodo ya pagado ni a la permanencia en curso, y se avisan con antelación razonable antes de la siguiente renovación."] },
    { h: "Datos de la empresa cliente", p: ["Los datos que la empresa carga siguen siendo suyos. Puede exportarlos en cualquier momento con las funciones de exportación de la aplicación. Al terminar la relación, conservaremos los datos durante el plazo que la ley exija o que se acuerde y después los borraremos.", "Nuestro tratamiento de los datos personales se rige por la política de privacidad y por el contrato de encargo de tratamiento que se firme con la empresa."] },
    { h: "Disponibilidad", p: ["Hacemos lo razonable para que el servicio esté disponible y funcione sin red en el móvil, pero no garantizamos un servicio ininterrumpido ni libre de errores. Los compromisos de nivel de servicio solo existen si se pactan por escrito."] },
    { h: "Responsabilidad", p: ["En la medida que permita la ley, no respondemos de daños indirectos ni de las decisiones laborales que tome la empresa a partir de la información de la aplicación."] },
    { h: "Terminación", p: ["La empresa puede dejar de usar la aplicación en cualquier momento, respetando la permanencia y los pagos ya hechos. Podemos suspender una cuenta que incumpla estos términos o que ponga en riesgo la seguridad de otras."] },
    { h: "Cambios en estos términos y aceptación", p: ["Podemos actualizar estos términos. La versión vigente es la indicada en la parte superior. La empresa acepta los términos al dar de alta su cuenta y la aceptación queda registrada con la fecha y la versión."] },
    ...(lleno(e.leyAplicable) ? [{ h: "Ley aplicable", p: [e.leyAplicable] }] : []),
  ],
  cookies: [
    { h: "Este sitio no usa cookies", p: ["El sitio no instala cookies ni guarda nada en tu dispositivo, no usa analítica de visitantes ni herramientas de seguimiento y no carga recursos de otros dominios. Por eso no muestra un aviso de consentimiento."] },
    { h: "Si esto cambia", p: ["Si en el futuro se añadiera algún almacenamiento no exento, pediríamos tu consentimiento antes, con opciones para aceptar y rechazar a la misma altura."] },
    { h: "La aplicación", p: ["La aplicación necesita guardar en el dispositivo la sesión y los datos cifrados que permiten trabajar sin red. Es un almacenamiento imprescindible para el servicio que has pedido al iniciar sesión."] },
  ],
};
}

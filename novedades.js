// Versiones de la app y sus novedades, de la más nueva a la más vieja.
//
// Para publicar una versión nueva, agregá una entrada AL PRINCIPIO de la lista
// con el número siguiente. Ese número se muestra arriba a la izquierda, renueva
// la caché offline (service-worker.js lee este archivo) y hace que la app avise
// que hay una actualización y muestre estas novedades al abrirse.
//
// Este archivo lo cargan la página y el service worker, así que tiene que ser
// JavaScript simple (sin import/export).
self.APP_RELEASES = [
  {
    version: 20,
    date: '30/12/2026',
    title: 'Registro seccional para todas las localidades',
    items: [
      'Si tu localidad no tiene un registro seccional publicado, como 9 de Julio (Corrientes), ahora podés elegir entre los demás registros de la provincia. La app te avisa que son de otras localidades: confirmá cuál corresponde.'
    ]
  },
  {
    version: 19,
    date: '30/12/2026',
    title: 'Tus montos por trámite',
    items: [
      'La app trae los mismos montos iniciales para todos, y ahora cada uno puede guardar los suyos: ajustalos en el presupuesto y tocá «Guardar como mis montos». Los próximos presupuestos de ese trámite salen con esos valores.',
      'En «Ver todos los trámites» cargás los montos de todos desde una sola pantalla, con buscador.',
      'Al iniciar un presupuesto nuevo, los montos y el factor de complejidad vuelven a los del trámite, en lugar de quedar los del presupuesto anterior.',
      'La copia JSON del historial también incluye tus montos, para pasarlos a otro dispositivo.'
    ]
  },
  {
    version: 18,
    date: '23/12/2026',
    title: 'Trámites en orden alfabético',
    items: [
      'El selector de trámites y el filtro del historial ahora muestran los trámites en orden alfabético, como en la página del DNRPA.'
    ]
  },
  {
    version: 17,
    date: '23/12/2026',
    title: 'Todos los trámites del DNRPA',
    items: [
      'El selector de trámites ahora incluye los trámites de la lista «Iniciar Trámite Online» del DNRPA, ordenados en grupos: prendas, leasing, bajas, motor y carrocería, cédulas y placas, informes, medidas judiciales y más.',
      'Cada trámite trae su lista de documentos y valores iniciales de aranceles y honorarios. Son estimados: revisalos y ajustalos en cada presupuesto.',
      'Los trámites que no llevan patente o vehículo (como los informes nominales) ya no la piden, y la valuación solo se pide cuando hay arancel o sellos porcentuales.',
      'El filtro del historial también tiene todos los trámites.'
    ]
  },
  {
    version: 16,
    date: '23/12/2026',
    title: 'Número de versión y novedades',
    items: [
      'Arriba a la izquierda se ve el número de versión de la app. Tocándolo se abren las novedades de cada versión.',
      'Si sale una versión nueva mientras usás la app, aparece un aviso para actualizar. Lo que estabas cargando queda guardado.',
      'Después de cada actualización se muestran las novedades en pantalla completa.'
    ]
  },
  {
    version: 15,
    date: '23/12/2026',
    title: 'Valuación con la patente',
    items: [
      'El botón «Sacar valuación con la patente» abre el estimador de costos del DNRPA y copia la patente para pegarla ahí.',
      'Si no tenés la patente (por ejemplo, un 0 km), usá «Sin patente: buscar por marca y modelo».'
    ]
  },
  {
    version: 14,
    date: '23/12/2026',
    title: 'Tus datos, avisos y respaldos',
    items: [
      'La primera vez, la app pide tu nombre y teléfono para que salgan en cada presupuesto. Sin esos datos no se puede imprimir ni enviar.',
      'Sin valuación DNRPA, el total se marca como incompleto en lugar de mostrar arancel y sellos en $0.',
      'En el historial podés importar una copia JSON exportada antes, por ejemplo para pasar los presupuestos a otro celular.',
      'La app carga más rápido.'
    ]
  },
  {
    version: 13,
    date: '23/12/2026',
    title: 'Encabezado en el celular',
    items: [
      'En el celular, los botones de arriba ya no tapan el nombre de la app.'
    ]
  }
];

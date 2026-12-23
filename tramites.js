// Catálogo de trámites, tomado de la lista «Iniciar Trámite Online» del DNRPA
// (www2.jus.gov.ar/dnrpa-site/#!/seleccionarTramite), más los que la app ya tenía.
//
// Cada trámite indica:
//   key      identificador interno (no cambiarlo: lo usan los presupuestos guardados)
//   label    nombre que se muestra
//   group    tema del trámite (solo para ordenar este archivo; el selector va en orden alfabético)
//   costs    perfil de costos iniciales (ver COST_PROFILES en app.js); los montos son
//            estimados y se pueden editar en cada presupuesto
//   docs     perfil de documentación (ver DOC_PROFILES en app.js), salvo los trámites
//            que tienen su propia lista en PROCEDURE_DOCUMENTS
//   needsDominio / needsVehicle  si el presupuesto exige patente o datos del vehículo
//
// Este archivo lo cargan la página y el service worker: JavaScript simple, sin import/export.
(function () {
  const G = {
    usados: 'Más usados',
    titularidad: 'Titularidad, domicilio y uso',
    inicial: 'Inscripción inicial',
    prendas: 'Prendas',
    leasing: 'Leasing',
    bajas: 'Bajas y devoluciones',
    motor: 'Motor, carrocería y chasis',
    cedulas: 'Cédulas, títulos, placas y duplicados',
    denuncias: 'Denuncias, recupero e infracciones',
    informes: 'Informes y certificados',
    judicial: 'Medidas judiciales y anotaciones personales'
  };

  const t = (key, label, group, costs, docs, opts = {}) => Object.assign(
    { key, label, group, costs, docs, needsDominio: true, needsVehicle: true }, opts);
  const persona = { needsDominio: false, needsVehicle: false };
  const sinPatente = { needsDominio: false };

  self.TRAMITES = [
    // Más usados (los que ya tenía la app)
    t('transferencia', 'Transferencia Dominial (Compraventa)', G.usados, 'porcentual', null),
    t('inscripcion_inicial', 'Inscripción Inicial (0 Km)', G.usados, 'porcentual', null, sinPatente),
    t('denuncia_venta', 'Denuncia de Venta (Formulario 11)', G.usados, 'denuncia_venta', null),
    t('informe_dominio', 'Informe de Dominio + Histórico + Multas', G.usados, 'informe', null),
    t('duplicado_cedula', 'Duplicado de Cédula de Identificación', G.usados, 'duplicado', null),
    t('baja_unidad', 'Baja del Automotor por Siniestro, Destrucción o Envejecimiento', G.usados, 'porcentual', null),
    t('cambio_radicacion', 'Cambio de Radicación Seccional', G.usados, 'porcentual', null),

    // Titularidad, domicilio y uso
    t('cambio_titular_denominacion', 'Cambio de titular, denominación social o destino', G.titularidad, 'fijo', 'titular'),
    t('cambio_domicilio', 'Cambio de domicilio', G.titularidad, 'fijo', 'titular'),
    t('cambio_uso', 'Cambio de uso', G.titularidad, 'verificacion', 'titular_f12'),
    t('denuncia_compra_posesion', 'Denuncia de compra y posesión', G.titularidad, 'fijo', 'titular'),
    t('inscripcion_posesion_tenencia', 'Inscripción de posesión o tenencia', G.titularidad, 'fijo', 'titular'),
    t('cancelacion_posesion_tenencia', 'Cancelación de posesión o tenencia', G.titularidad, 'fijo', 'titular'),
    t('consignacion_f17', 'Consignación de automotor (Formulario 17)', G.titularidad, 'fijo', 'titular'),
    t('estipulacion_terceros_alta', 'Estipulación a favor de terceros: aceptación (alta de tercero)', G.titularidad, 'fijo', 'titular'),
    t('estipulacion_terceros_baja', 'Estipulación a favor de terceros: revocación (baja de tercero)', G.titularidad, 'fijo', 'titular'),
    t('rectificacion_datos', 'Rectificación de datos', G.titularidad, 'fijo', 'titular'),
    t('certificacion_firmas', 'Certificación de firmas', G.titularidad, 'fijo', 'titular'),
    t('anotacion_endoso', 'Anotación de endoso', G.titularidad, 'fijo', 'titular'),
    t('cancelacion_endoso', 'Cancelación de endoso', G.titularidad, 'fijo', 'titular'),
    t('anotacion_locacion', 'Anotación de locación', G.titularidad, 'fijo', 'titular'),
    t('cancelacion_locacion', 'Cancelación de locación', G.titularidad, 'fijo', 'titular'),
    t('confirmacion_bienes_sef', 'Confirmación de bienes para sociedades en formación (SEF)', G.titularidad, 'fijo', 'sociedad'),
    t('anulacion_sef', 'Anulación de sociedad en formación (SEF)', G.titularidad, 'fijo', 'sociedad'),

    // Inscripción inicial
    t('inscripcion_inicial_prenda_digital', 'Inscripción inicial de 0 km con prenda digital', G.inicial, 'porcentual', 'inicial', sinPatente),
    t('inscripcion_inicial_subastado', 'Inscripción inicial de subastado', G.inicial, 'porcentual', 'inicial', sinPatente),

    // Prendas
    t('inscripcion_prenda', 'Inscripción de prenda', G.prendas, 'fijo', 'prenda'),
    t('cancelacion_prenda', 'Cancelación de prenda', G.prendas, 'fijo', 'prenda'),
    t('modificacion_prenda', 'Modificación de prenda', G.prendas, 'fijo', 'prenda'),
    t('reinscripcion_prenda', 'Reinscripción de prenda', G.prendas, 'fijo', 'prenda'),
    t('condicionamiento_prenda', 'Condicionamiento de prenda por transferencia o 0 km', G.prendas, 'fijo', 'prenda'),

    // Leasing
    t('inscripcion_leasing', 'Inscripción de contrato de leasing', G.leasing, 'fijo', 'leasing'),
    t('cancelacion_leasing', 'Cancelación de contrato de leasing', G.leasing, 'fijo', 'leasing'),
    t('modificacion_leasing', 'Modificación de contrato de leasing', G.leasing, 'fijo', 'leasing'),
    t('renovacion_leasing', 'Renovación de contrato de leasing', G.leasing, 'fijo', 'leasing'),

    // Bajas y devoluciones
    t('baja_temporal', 'Automotor: baja temporal', G.bajas, 'baja', 'baja'),
    t('baja_recuperacion_piezas', 'Baja de automotor con recuperación de piezas', G.bajas, 'baja', 'baja'),
    t('baja_exportacion', 'Baja de automotor para exportación definitiva', G.bajas, 'baja', 'baja'),
    t('baja_carroceria', 'Baja de carrocería', G.bajas, 'baja', 'baja'),
    t('baja_motor_otras', 'Baja de motor por otras causas', G.bajas, 'baja', 'baja'),
    t('baja_motor_siniestro', 'Baja de motor por siniestro, destrucción o envejecimiento', G.bajas, 'baja', 'baja'),
    t('baja_moto_exportacion', 'Baja de motovehículo para exportación definitiva', G.bajas, 'baja', 'baja'),
    t('baja_moto_siniestro', 'Baja de motovehículo por siniestro, destrucción o envejecimiento', G.bajas, 'baja', 'baja'),
    t('devolucion_automotor', 'Devolución de automotor a titular', G.bajas, 'verificacion', 'titular_f12'),
    t('devolucion_moto', 'Devolución de motovehículo a titular', G.bajas, 'verificacion', 'titular_f12'),

    // Motor, carrocería y chasis
    t('actualizacion_carroceria', 'Actualización de carrocería', G.motor, 'verificacion', 'motor'),
    t('alta_carroceria', 'Alta de carrocería', G.motor, 'verificacion', 'motor'),
    t('alta_motor_inscripto', 'Alta de motor para vehículo inscripto', G.motor, 'verificacion', 'motor'),
    t('alta_motor_usado', 'Alta de motor usado, armado fuera de fábrica o garantía', G.motor, 'verificacion', 'motor'),
    t('alta_motor_importado', 'Alta de nuevo motor importado', G.motor, 'verificacion', 'motor'),
    t('alta_motor_nacional', 'Alta de nuevo motor nacional', G.motor, 'verificacion', 'motor'),
    t('cambio_cuadro_chasis', 'Cambio de cuadro o chasis', G.motor, 'verificacion', 'motor'),
    t('cambio_tipo_carroceria', 'Cambio de tipo de carrocería', G.motor, 'verificacion', 'motor'),
    t('rpa_chasis', 'RPA/RPM para chasis o cuadro', G.motor, 'verificacion', 'motor'),
    t('rpa_motor', 'RPA/RPM para motor', G.motor, 'verificacion', 'motor'),
    t('rpa_motor_simultaneo', 'RPA/RPM para motor simultáneo', G.motor, 'verificacion', 'motor'),

    // Cédulas, títulos, placas y duplicados
    t('duplicado_titulo', 'Duplicado de título', G.cedulas, 'duplicado', 'titular'),
    t('expedicion_adicional_cedula', 'Expedición adicional de cédula', G.cedulas, 'duplicado', 'titular'),
    t('revocacion_cedula_autorizado', 'Revocación de cédula para autorizado a conducir', G.cedulas, 'duplicado', 'titular'),
    t('reposicion_placa', 'Reposición de placa metálica', G.cedulas, 'verificacion', 'placa'),
    t('placa_alternativa_trailer', 'Placa de identificación alternativa metálica para tráiler', G.cedulas, 'duplicado', 'titular'),
    t('recuperacion_constancia_titulo', 'Recuperación de constancia de asignación de título', G.cedulas, 'duplicado', 'titular'),
    t('duplicado_cert_baja_automotor', 'Duplicado de certificado de baja de automotor', G.cedulas, 'duplicado', 'titular'),
    t('duplicado_cert_baja_carroceria', 'Duplicado de certificado de baja de carrocería, chasis o cuadro', G.cedulas, 'duplicado', 'titular'),
    t('duplicado_cert_baja_motor', 'Duplicado de certificado de baja de motor', G.cedulas, 'duplicado', 'titular'),
    t('duplicado_cert_robo', 'Duplicado de certificado de denuncia de robo o hurto', G.cedulas, 'duplicado', 'titular'),
    t('duplicado_cert_nacionalizacion', 'Duplicado de certificado de nacionalización', G.cedulas, 'duplicado', 'titular'),
    t('duplicado_cert_recupero', 'Duplicado de certificado de recupero', G.cedulas, 'duplicado', 'titular'),

    // Denuncias, recupero e infracciones
    t('denuncia_robo_hurto', 'Denuncia de robo o hurto', G.denuncias, 'fijo', 'denuncia'),
    t('comunicacion_recupero', 'Comunicación de recupero', G.denuncias, 'verificacion', 'denuncia'),
    t('pago_infracciones', 'Pago, justificación o negativa de pago de infracciones', G.denuncias, 'fijo', 'titular'),

    // Informes y certificados
    t('certificado_dominio', 'Certificado de dominio', G.informes, 'informe', 'informe'),
    t('certificado_cambio_titularidad', 'Certificado de cambio de titularidad', G.informes, 'informe', 'informe'),
    t('informe_anotaciones_personales', 'Informe de anotaciones personales', G.informes, 'informe', 'informe', persona),
    t('informe_nominal', 'Informe nominal nacional', G.informes, 'informe', 'informe', persona),
    t('informe_nominal_historico', 'Informe nominal histórico nacional', G.informes, 'informe', 'informe', persona),
    t('consulta_legajo', 'Consulta de legajo', G.informes, 'informe', 'informe'),
    t('fotocopia_constancias', 'Fotocopia de constancias registrales', G.informes, 'informe', 'informe'),

    // Medidas judiciales y anotaciones personales
    t('oficio_judicial_embargo', 'Anotaciones personales, oficio judicial o inscripción de embargo', G.judicial, 'fijo', 'judicial', persona),
    t('inscripcion_medida_judicial', 'Inscripción de medida judicial', G.judicial, 'fijo', 'judicial'),
    t('modificacion_medida_judicial', 'Modificación de medida judicial', G.judicial, 'fijo', 'judicial'),
    t('levantamiento_medida_judicial', 'Levantamiento de medida judicial', G.judicial, 'fijo', 'judicial'),
    t('reinscripcion_medida_judicial', 'Reinscripción de medida judicial', G.judicial, 'fijo', 'judicial'),
    t('modificacion_anotaciones_personales', 'Modificación de anotaciones personales', G.judicial, 'fijo', 'judicial', persona),
    t('levantamiento_anotaciones_personales', 'Levantamiento de anotaciones personales', G.judicial, 'fijo', 'judicial', persona),
    t('reinscripcion_anotaciones_personales', 'Reinscripción de anotaciones personales', G.judicial, 'fijo', 'judicial', persona)
  ];
})();

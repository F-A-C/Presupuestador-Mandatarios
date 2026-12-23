# Presupuestador-Mandatarios

## Almacenamiento

Los presupuestos, la configuración del mandatario y el borrador en curso se
guardan solo en el navegador (`localStorage`). No hay inicio de sesión ni
sincronización en la nube: los datos quedan en cada dispositivo y se pierden si se
borran los datos del navegador. Para respaldarlos, usá la exportación a CSV o JSON
del historial. La copia JSON se puede volver a cargar con «Importar Copia (JSON)»,
por ejemplo para pasar los presupuestos a otro dispositivo: se suman los que no
estaban y se actualizan los que en la copia tienen una versión más nueva.

## Datos del mandatario

La primera vez que se abre la app pide el nombre y el teléfono del mandatario,
que salen en cada presupuesto. Sin esos datos no se puede imprimir ni enviar.

## Provincias y localidades

Las 24 jurisdicciones se eligen en el primer selector. Las localidades se
cargan para la provincia seleccionada desde la API oficial de Georef
(`apis.datos.gob.ar/georef`) y se guardan en la caché local para reutilizarlas
sin conexión. La primera consulta de una provincia requiere conexión a internet.

## Registros seccionales

El selector de registros seccionales se filtra por provincia y localidad usando
el directorio público de la DNRPA. La fuente y la fecha de consulta están
incluidas en `registros-seccionales.json`; el archivo también se guarda en la
caché offline de la aplicación. En CABA, donde el directorio agrupa las oficinas
bajo «CABA», se muestran esos registros para cualquiera de sus localidades.
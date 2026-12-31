# Presupuestador-Mandatarios

## Almacenamiento

Los presupuestos, la configuración del mandatario, los montos por trámite y el
borrador en curso se guardan solo en el navegador (`localStorage`). No hay inicio de sesión ni
sincronización en la nube: los datos quedan en cada dispositivo y se pierden si se
borran los datos del navegador. Para respaldarlos, usá la exportación a CSV o JSON
del historial. La copia JSON se puede volver a cargar con «Importar Copia (JSON)»,
por ejemplo para pasar los presupuestos a otro dispositivo: se suman los que no
estaban y se actualizan los que en la copia tienen una versión más nueva. La copia
JSON también lleva los montos por trámite; el CSV, no.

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
Si ningún registro figura con el nombre de la localidad, se ofrecen todos los de la
provincia con un aviso; la app no sugiere cuál corresponde por jurisdicción.

## Trámites

La lista de trámites está en `tramites.js`, tomada de «Iniciar Trámite Online»
del DNRPA. Cada trámite tiene un perfil de costos iniciales (`COST_PROFILES` en
`app.js`) y uno de documentación (`DOC_PROFILES`). El selector los muestra en orden alfabético. Los montos son estimados:
el usuario puede guardar los suyos para cada trámite («Guardar como mis montos» o
«Ver todos los trámites») y también editarlos en cada presupuesto. No cambies el `key` de un trámite existente: lo usan
los presupuestos guardados.

## Estilos (Tailwind)

Los estilos de Tailwind ya vienen generados en `tailwind.css`, así la app no
descarga ni ejecuta Tailwind en cada visita. Si agregás o cambiás clases en
`index.html` o `app.js`, regenerá el archivo (requiere Node.js):

```
npm install
npm run build:css
```

Sin ese paso, las clases nuevas no tienen estilo. La configuración (colores
`brand`, fuente Inter) está en `tailwind.config.cjs`.

## Versiones y novedades

La versión de la app y sus novedades están en `novedades.js`. Para publicar
una versión nueva, agregá una entrada al principio de la lista con el número
siguiente y una lista corta de cambios. Con eso:

- el número nuevo aparece arriba a la izquierda;
- `service-worker.js` renueva la caché offline;
- quien tenga la app abierta ve un aviso para actualizar;
- al abrir la versión nueva se muestran sus novedades en pantalla completa.

Tocando el número de versión se abren las novedades de todas las versiones.

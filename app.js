    // Mandatario Configuration
    // Datos del mandatario: empiezan vacíos y se piden la primera vez que se abre la app.
    const GESTOR_CONFIG = {
      studioName: "",
      gestorName: "",
      matricula: "",
      phone: "",
      email: "",
      address: ""
    };

    // Valores de ejemplo de versiones anteriores. Si siguen guardados, se descartan
    // para que no salgan impresos como si fueran datos reales.
    const SAMPLE_CONFIG_VALUES = {
      studioName: ["GESTORÍA AUTOMOTOR CORRIENTES"],
      gestorName: ["DRA. MARÍA LAURA BENÍTEZ"],
      matricula: ["MATR. DNRPA Nº 48.912", "MATR. M.N. 48.912"],
      phone: ["3794-223344"],
      email: ["CONTACTO@GESTORIACORRIENTES.COM"],
      address: ["JUNÍN 1420, CORRIENTES CAPITAL", "CALLE JUNÍN 1420, CORRIENTES CAPITAL"]
    };

    function clearSampleConfigValues() {
      Object.entries(SAMPLE_CONFIG_VALUES).forEach(([field, samples]) => {
        const value = String(GESTOR_CONFIG[field] || '').trim().toUpperCase();
        if (samples.includes(value)) GESTOR_CONFIG[field] = '';
      });
    }

    function isConfigComplete() {
      return Boolean(String(GESTOR_CONFIG.gestorName || '').trim() &&
        String(GESTOR_CONFIG.phone || '').trim());
    }

    // Antes de imprimir o enviar un presupuesto, pide los datos del mandatario si faltan.
    function ensureConfigComplete() {
      if (isConfigComplete()) return true;
      showToast('Antes de enviar o imprimir, cargá tu nombre y teléfono.', 'error');
      openConfigModal(true);
      return false;
    }

    const STORAGE_KEYS = {
      budgets: 'gestoria_presupuestos_v2',
      config: 'gestoria_config_v2',
      draft: 'gestoria_borrador_v2',
      tariffs: 'gestoria_montos_v1'
    };

    // Antes los datos se guardaban por usuario (`<clave>_<uid>`). Si la clave general
    // está vacía, se adopta la primera copia por usuario que se encuentre para no perder datos.
    function migrateLegacyUserKey(baseKey) {
      try {
        if (localStorage.getItem(baseKey) !== null) return;
        const legacyKey = Object.keys(localStorage).find(key => key.startsWith(`${baseKey}_`));
        if (legacyKey) localStorage.setItem(baseKey, localStorage.getItem(legacyKey));
      } catch (error) {
        console.warn('No se pudieron migrar los datos locales:', error);
      }
    }

    // Checklist template according to procedure
    const PROCEDURE_DOCUMENTS = {
      transferencia: [
        { id: "doc_titulo", name: "Título de Propiedad (Digital CAT o Físico)", default: true },
        { id: "doc_cedula", name: "Cédula Verde / Identificación del Vehículo", default: true },
        { id: "doc_08", name: "Formulario 08 (Firmado y Certificado por ambas partes)", default: true },
        { id: "doc_f12", name: "Verificación Policial F-12 (Vigente 150 días)", default: true },
        { id: "doc_dni", name: "DNI Comprador y Vendedor (Fotocopias vigentes)", default: true },
        { id: "doc_cuil", name: "Constancia de CUIL / CUIT (Comprador y Vendedor)", default: true },
        { id: "doc_acor", name: "Libre Deuda Patente Automotor (ACOR / Municipio)", default: false },
        { id: "doc_multas", name: "Libre Deuda Infracciones (SUGIT / Provincial)", default: false }
      ],
      inscripcion_inicial: [
        { id: "doc_factura", name: "Factura de Compra de la Concesionaria", default: true },
        { id: "doc_cert_fab", name: "Certificado de Fabricación / Aduana", default: true },
        { id: "doc_01", name: "Formulario 01 firmado por concesionaria", default: true },
        { id: "doc_f12", name: "Verificación Policial F-12 (si aplica)", default: false },
        { id: "doc_dni", name: "DNI Comprador / Adquirente", default: true },
        { id: "doc_cuil", name: "Constancia de CUIL / CUIT Adquirente", default: true }
      ],
      denuncia_venta: [
        { id: "doc_08_copia", name: "Constancia o boleto de compraventa entregado", default: true },
        { id: "doc_datos_comp", name: "Nombre, DNI y Domicilio real del adquirente", default: true },
        { id: "doc_dni_titular", name: "DNI Titular Registral solicitante", default: true },
        { id: "doc_cuil_titular", name: "Constancia de CUIL / CUIT Titular", default: true }
      ],
      informe_dominio: [
        { id: "doc_dominio", name: "Número de dominio / Patente a consultar", default: true },
        { id: "doc_interes", name: "Acreditación de interés legítimo", default: true }
      ],
      duplicado_cedula: [
        { id: "doc_denuncia", name: "Denuncia policial o manifestación por extravío", default: true },
        { id: "doc_dni_titular", name: "DNI Titular Registral", default: true },
        { id: "doc_titulo", name: "Título o constancia de radicación", default: true }
      ],
      baja_unidad: [
        { id: "doc_chapas", name: "Placas metálicas de identificación (Chapas)", default: true },
        { id: "doc_titulo", name: "Título de Propiedad original", default: true },
        { id: "doc_cedulas", name: "Todas las cédulas emitidas vigentes", default: true },
        { id: "doc_f04", name: "Formulario 04 firmado", default: true }
      ],
      cambio_radicacion: [
        { id: "doc_titulo", name: "Título de Propiedad original", default: true },
        { id: "doc_cedula", name: "Cédula de Identificación", default: true },
        { id: "doc_f02", name: "Formulario 02 de cambio de radicación", default: true },
        { id: "doc_domicilio", name: "Certificado de Domicilio o nuevo DNI en Corrientes", default: true }
      ]
    };

    // ---------- Catálogo de trámites (tramites.js) ----------
    const TRAMITES = Array.isArray(window.TRAMITES) ? window.TRAMITES : [];
    const TRAMITES_BY_KEY = Object.fromEntries(TRAMITES.map(tramite => [tramite.key, tramite]));

    // Costos iniciales por perfil. Son estimados: valen hasta que el usuario guarda los suyos
    // para ese trámite (ver «Mis montos»), y también se pueden ajustar en cada presupuesto.
    // `porcentual` cobra arancel DNRPA y sellos DGR sobre la valuación.
    const COST_PROFILES = {
      porcentual: { porcentual: true, forms: 38500, f12: 26000, acor: 9500, honorario: 75000 },
      fijo: { forms: 22000, f12: 0, acor: 0, honorario: 35000 },
      verificacion: { forms: 22000, f12: 26000, acor: 0, honorario: 45000 },
      baja: { forms: 22000, f12: 26000, acor: 9500, honorario: 45000 },
      informe: { forms: 14500, f12: 0, acor: 0, honorario: 25000 },
      denuncia_venta: { forms: 28000, f12: 0, acor: 0, honorario: 45000 },
      duplicado: { forms: 22000, f12: 0, acor: 0, honorario: 35000 }
    };

    // Documentación por perfil, para los trámites que no tienen lista propia en PROCEDURE_DOCUMENTS.
    const DOC = (id, name) => ({ id, name, default: false });
    const DOC_F12 = DOC('doc_f12', 'Verificación Policial F-12 (Vigente 150 días)');
    const DOC_TITULAR = [
      DOC('doc_dni_titular', 'DNI del titular o solicitante'),
      DOC('doc_cuil_titular', 'Constancia de CUIL / CUIT'),
      DOC('doc_titulo', 'Título del automotor'),
      DOC('doc_cedula', 'Cédula de identificación del vehículo'),
      DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
    ];
    const DOC_PROFILES = {
      titular: DOC_TITULAR,
      titular_f12: [...DOC_TITULAR, DOC_F12],
      sociedad: [
        DOC('doc_sef', 'Constancia de la sociedad en formación'),
        DOC('doc_dni_socios', 'DNI de los socios o del representante'),
        DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
      ],
      inicial: [
        DOC('doc_factura', 'Factura de compra o acta de subasta'),
        DOC('doc_cert_fab', 'Certificado de fabricación o de importación'),
        DOC('doc_01', 'Solicitud Tipo 01 firmada'),
        DOC('doc_dni', 'DNI del adquirente'),
        DOC('doc_cuil', 'Constancia de CUIL / CUIT del adquirente')
      ],
      prenda: [
        DOC('doc_contrato_prenda', 'Contrato de prenda / Solicitud Tipo firmada'),
        DOC('doc_dni_partes', 'DNI del deudor y del acreedor'),
        DOC('doc_cuil_partes', 'Constancia de CUIL / CUIT de las partes'),
        DOC('doc_titulo', 'Título del automotor')
      ],
      leasing: [
        DOC('doc_contrato_leasing', 'Contrato de leasing'),
        DOC('doc_dni_partes', 'DNI / CUIT del dador y del tomador'),
        DOC('doc_titulo', 'Título del automotor'),
        DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
      ],
      baja: [
        DOC('doc_titulo', 'Título de Propiedad original'),
        DOC('doc_cedulas', 'Todas las cédulas emitidas'),
        DOC('doc_chapas', 'Placas metálicas de identificación (Chapas)'),
        DOC('doc_f04', 'Solicitud Tipo 04 firmada'),
        DOC('doc_dni_titular', 'DNI del titular'),
        DOC_F12
      ],
      motor: [
        DOC('doc_origen', 'Factura o certificado de origen del motor, carrocería o chasis'),
        DOC_F12,
        DOC('doc_titulo', 'Título del automotor'),
        DOC('doc_cedula', 'Cédula de identificación del vehículo'),
        DOC('doc_dni_titular', 'DNI del titular'),
        DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
      ],
      placa: [
        DOC('doc_denuncia', 'Denuncia policial de robo o pérdida (si corresponde)'),
        DOC('doc_dni_titular', 'DNI del titular'),
        DOC('doc_cedula', 'Cédula de identificación del vehículo'),
        DOC_F12,
        DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
      ],
      denuncia: [
        DOC('doc_denuncia', 'Denuncia policial'),
        DOC('doc_dni_titular', 'DNI del titular'),
        DOC('doc_titulo_cedula', 'Título y cédula (si los tiene)'),
        DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
      ],
      informe: [
        DOC('doc_solicitud_informe', 'Solicitud Tipo de informe o certificado'),
        DOC('doc_dni_solicitante', 'DNI del solicitante'),
        DOC('doc_datos_consulta', 'Dominio o datos de la persona a consultar')
      ],
      judicial: [
        DOC('doc_oficio', 'Oficio judicial'),
        DOC('doc_dni_presentante', 'DNI del presentante'),
        DOC('doc_solicitud', 'Solicitud Tipo del trámite firmada')
      ]
    };

    function getProcedure(key) {
      return TRAMITES_BY_KEY[key] || TRAMITES_BY_KEY.transferencia || {
        key: 'transferencia', costs: 'porcentual', needsDominio: true, needsVehicle: true
      };
    }

    function getProcedureDocuments(key) {
      if (PROCEDURE_DOCUMENTS[key]) return PROCEDURE_DOCUMENTS[key];
      const tramite = TRAMITES_BY_KEY[key];
      return (tramite && DOC_PROFILES[tramite.docs]) || PROCEDURE_DOCUMENTS.transferencia;
    }

    function getCostProfile(key) {
      return COST_PROFILES[getProcedure(key).costs] || COST_PROFILES.porcentual;
    }

    function getDnrpaRateForOrigin(origin) {
      if (origin === 'importado') return 2.0;
      if (origin === 'nacional') return 1.5;
      return 1.0;
    }

    // ---------- Mis montos: valores propios por trámite ----------
    // userTariffs[key] = { forms, f12, acor, honorario, dgrRate, updatedAt }. Solo están los
    // trámites que el usuario guardó; el resto usa los estimados de COST_PROFILES.
    // La alícuota DNRPA no se guarda: depende del origen del vehículo.
    const TARIFF_FIELDS = [
      { id: 'forms', label: 'Formularios ($)' },
      { id: 'f12', label: 'Verificación F-12 ($)' },
      { id: 'acor', label: 'Impositiva y ACOR ($)' },
      { id: 'honorario', label: 'Honorario base ($)' },
      { id: 'dgrRate', label: 'Sellos DGR (%)' }
    ];
    let userTariffs = {};

    // Lee montos guardados o importados y descarta lo que no sea válido.
    function sanitizeTariffs(raw) {
      const clean = {};
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
      Object.entries(raw).forEach(([key, value]) => {
        if (!Object.prototype.hasOwnProperty.call(TRAMITES_BY_KEY, key)) return;
        if (!value || typeof value !== 'object') return;
        const valid = TARIFF_FIELDS.every(({ id }) => typeof value[id] === 'number' &&
          Number.isFinite(value[id]) && value[id] >= 0 && (id !== 'dgrRate' || value[id] <= 100));
        if (!valid) return;
        const entry = { updatedAt: Number.isNaN(Date.parse(value.updatedAt)) ? '' : String(value.updatedAt) };
        TARIFF_FIELDS.forEach(({ id }) => { entry[id] = value[id]; });
        clean[key] = entry;
      });
      return clean;
    }

    function loadUserTariffs() {
      try {
        userTariffs = sanitizeTariffs(JSON.parse(localStorage.getItem(STORAGE_KEYS.tariffs)));
      } catch (error) {
        console.warn('No se pudieron leer los montos guardados:', error);
      }
    }

    // Aplica los cambios ({ key: montos } para guardar, { key: null } para volver al estimado)
    // sobre lo último guardado, por si hay otra pestaña abierta. Devuelve si se pudo guardar.
    function updateUserTariffs(changes) {
      loadUserTariffs();
      const next = { ...userTariffs };
      const updatedAt = new Date().toISOString();
      Object.entries(changes).forEach(([key, values]) => {
        if (values) next[key] = { updatedAt, ...values };
        else delete next[key];
      });
      try {
        localStorage.setItem(STORAGE_KEYS.tariffs, JSON.stringify(next));
      } catch (error) {
        console.error('No se pudieron guardar los montos:', error);
        showToast('No se pudieron guardar tus montos en este dispositivo.', 'error');
        return false;
      }
      userTariffs = next;
      return true;
    }

    function getEstimatedTariff(key) {
      const { forms, f12, acor, honorario, porcentual } = getCostProfile(key);
      return { forms, f12, acor, honorario, dgrRate: porcentual ? 1.5 : 0 };
    }

    // Montos con los que arranca un presupuesto: los del usuario o, si no guardó, los estimados.
    function getInitialTariff(key) {
      return userTariffs[key] || getEstimatedTariff(key);
    }

    function sameTariff(a, b) {
      return TARIFF_FIELDS.every(({ id }) => a[id] === b[id]);
    }

    function readFormTariff() {
      const value = id => Math.max(0, parseFloat(document.getElementById(id).value) || 0);
      return {
        forms: value('cost-forms-fixed'),
        f12: value('cost-f12-verif'),
        acor: value('cost-acor-tax'),
        honorario: value('honorario-base'),
        dgrRate: Math.min(100, value('tax-dgr-rate'))
      };
    }

    // Indica de dónde salen los montos del presupuesto que se está editando.
    function renderTariffStatus() {
      const status = document.getElementById('tariff-status');
      const saveButton = document.getElementById('tariff-save-btn');
      if (!status || !saveButton) return;
      const key = document.getElementById('procedure-type').value;
      const saved = userTariffs[key];
      const unchanged = sameTariff(readFormTariff(), getInitialTariff(key));
      if (saved) {
        status.textContent = unchanged
          ? 'Usando tus montos guardados para este trámite.'
          : 'Cambiaste los montos solo en este presupuesto.';
      } else {
        status.textContent = unchanged
          ? 'Montos iniciales de la app. Si querés otros, cambialos y guardalos.'
          : 'Cambiaste los montos solo en este presupuesto.';
      }
      saveButton.disabled = Boolean(saved && unchanged);
    }

    function saveCurrentTariff() {
      const select = document.getElementById('procedure-type');
      if (!updateUserTariffs({ [select.value]: readFormTariff() })) return;
      renderTariffStatus();
      showToast(`Listo: los próximos presupuestos de «${select.selectedOptions[0].text}» salen con estos montos.`, 'success');
    }

    // Ejecuta un cambio de montos guardados y, si el presupuesto en pantalla es nuevo y nadie
    // tocó sus montos, lo pone al día. Los presupuestos ya guardados no cambian.
    function withTariffRefresh(change) {
      const key = document.getElementById('procedure-type').value;
      const untouched = sameTariff(readFormTariff(), getInitialTariff(key));
      const isSavedBudget = budgetDatabase.some(b => b.id === activeBudgetId);
      const result = change();
      if (untouched && !isSavedBudget && !sameTariff(readFormTariff(), getInitialTariff(key))) {
        applyProcedureCosts(key);
        triggerFormUpdate();
      }
      renderTariffStatus();
      return result;
    }

    const normalizeSearch = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const formatTariffValue = value => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 4 }).format(value);

    // Acepta 38500, 38.500, 38.500,50 y 1,5 o 1.5. Devuelve null si no es un número válido.
    function parseTariffValue(text, isPercentage) {
      let value = text.replace(/[\s$%]/g, '');
      if (!isPercentage && /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(value)) value = value.replace(/\./g, '');
      value = value.replace(',', '.');
      if (!/^\d+(\.\d+)?$/.test(value)) return null;
      const number = Number(value);
      return Number.isFinite(number) && (!isPercentage || number <= 100) ? number : null;
    }

    // Filas abiertas en la ventana «Mis montos»: { key, element, inputs, badge, initial, reset }.
    let tariffRows = [];

    function isTariffRowChanged(row) {
      return row.reset || TARIFF_FIELDS.some(({ id }) => row.inputs[id].value !== row.initial[id]);
    }

    function renderTariffRowBadge(row) {
      const own = Boolean(userTariffs[row.key]);
      const changed = isTariffRowChanged(row);
      row.badge.textContent = changed ? 'Sin guardar' : (own ? 'Tus montos' : 'Inicial');
      row.badge.className = `shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${changed
        ? 'bg-amber-100 text-amber-800'
        : (own ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600')}`;
      row.resetButton.classList.toggle('hidden', !own || row.reset);
    }

    function buildTariffRow(tramite) {
      const tariff = getInitialTariff(tramite.key);
      const row = { key: tramite.key, search: normalizeSearch(tramite.label), inputs: {}, initial: {}, reset: false };

      row.element = document.createElement('section');
      row.element.className = 'p-3 rounded-xl border border-slate-200 bg-white';
      const head = document.createElement('div');
      head.className = 'flex items-start justify-between gap-2';
      const title = document.createElement('h4');
      title.className = 'text-xs font-semibold text-slate-800 leading-snug';
      title.textContent = tramite.label;
      row.badge = document.createElement('span');
      head.append(title, row.badge);

      const grid = document.createElement('div');
      grid.className = 'mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end';
      TARIFF_FIELDS.forEach(({ id, label }) => {
        const field = document.createElement('label');
        field.className = 'block text-[10px] font-medium text-slate-600';
        field.textContent = label;
        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.className = 'mt-0.5 w-full py-1.5 px-2 text-sm rounded border border-slate-300 text-slate-800 font-medium';
        input.value = formatTariffValue(tariff[id]);
        input.addEventListener('input', () => {
          row.reset = false;
          input.removeAttribute('aria-invalid');
          renderTariffRowBadge(row);
        });
        row.inputs[id] = input;
        row.initial[id] = input.value;
        field.appendChild(input);
        grid.appendChild(field);
      });

      row.resetButton = document.createElement('button');
      row.resetButton.type = 'button';
      row.resetButton.className = 'mt-2 text-[11px] font-semibold text-brand-600 hover:text-brand-800';
      row.resetButton.textContent = 'Volver al monto inicial';
      row.resetButton.addEventListener('click', () => {
        const estimated = getEstimatedTariff(row.key);
        TARIFF_FIELDS.forEach(({ id }) => {
          row.inputs[id].value = formatTariffValue(estimated[id]);
          row.inputs[id].removeAttribute('aria-invalid');
        });
        row.reset = true;
        renderTariffRowBadge(row);
      });

      row.element.append(head, grid, row.resetButton);
      renderTariffRowBadge(row);
      return row;
    }

    function openTariffsModal() {
      loadUserTariffs();
      tariffRows = [...TRAMITES]
        .sort((x, y) => x.label.localeCompare(y.label, 'es', { sensitivity: 'base' }))
        .map(buildTariffRow);
      document.getElementById('tariffs-list').replaceChildren(...tariffRows.map(row => row.element));
      document.getElementById('tariffs-search').value = '';
      document.getElementById('tariffs-count').textContent =
        `${Object.keys(userTariffs).length} de ${TRAMITES.length} trámites con tus montos`;
      filterTariffRows();
      const modal = document.getElementById('tariffs-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.getElementById('tariffs-list').parentElement.scrollTop = 0;
    }

    function filterTariffRows() {
      const words = normalizeSearch(document.getElementById('tariffs-search').value).split(/\s+/);
      let visible = 0;
      tariffRows.forEach(row => {
        const matches = words.every(word => row.search.includes(word));
        row.element.classList.toggle('hidden', !matches);
        if (matches) visible++;
      });
      document.getElementById('tariffs-empty').classList.toggle('hidden', visible > 0);
    }

    function hideTariffsModal() {
      const modal = document.getElementById('tariffs-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function closeTariffsModal() {
      if (tariffRows.some(isTariffRowChanged) &&
          !window.confirm('Hay montos sin guardar. ¿Cerrar y descartar esos cambios?')) return;
      hideTariffsModal();
    }

    function saveTariffsModal() {
      const changes = {};
      let firstInvalid = null;
      tariffRows.filter(isTariffRowChanged).forEach(row => {
        if (row.reset) {
          changes[row.key] = null;
          return;
        }
        const values = {};
        TARIFF_FIELDS.forEach(({ id }) => {
          values[id] = parseTariffValue(row.inputs[id].value, id === 'dgrRate');
          if (values[id] === null) {
            row.inputs[id].setAttribute('aria-invalid', 'true');
            firstInvalid = firstInvalid || row.inputs[id];
          }
        });
        changes[row.key] = values;
      });
      if (firstInvalid) {
        document.getElementById('tariffs-search').value = '';
        filterTariffRows();
        firstInvalid.focus();
        showToast('Hay un monto que no es válido. Si no se cobra, poné 0.', 'error');
        return;
      }
      const count = Object.keys(changes).length;
      if (count > 0 && !withTariffRefresh(() => updateUserTariffs(changes))) return;
      hideTariffsModal();
      if (count > 0) {
        showToast(count === 1 ? 'Montos guardados para 1 trámite.' : `Montos guardados para ${count} trámites.`, 'success');
      }
    }

    // Carga en el formulario los montos iniciales del trámite elegido.
    function applyProcedureCosts(key) {
      const profile = getCostProfile(key);
      const tariff = getInitialTariff(key);
      const origin = document.getElementById('vehicle-origin').value;
      document.getElementById('tax-dnrpa-rate').value = profile.porcentual ? getDnrpaRateForOrigin(origin) : 0;
      document.getElementById('tax-dgr-rate').value = tariff.dgrRate;
      document.getElementById('cost-forms-fixed').value = tariff.forms;
      document.getElementById('cost-f12-verif').value = tariff.f12;
      document.getElementById('cost-acor-tax').value = tariff.acor;
      document.getElementById('honorario-base').value = tariff.honorario;
    }

    // Arma el selector de trámites (y el filtro del historial) en orden alfabético.
    function populateProcedureSelects() {
      if (!TRAMITES.length) return;
      const sorted = [...TRAMITES].sort((x, y) =>
        x.label.localeCompare(y.label, 'es', { sensitivity: 'base' }));
      const fill = (select, firstOption) => {
        const current = select.value;
        select.innerHTML = '';
        if (firstOption) select.appendChild(firstOption);
        sorted.forEach(tramite => select.appendChild(new Option(tramite.label, tramite.key)));
        if (current && [...select.options].some(option => option.value === current)) select.value = current;
      };
      const procedureSelect = document.getElementById('procedure-type');
      fill(procedureSelect);
      if (!procedureSelect.value) procedureSelect.value = 'transferencia';
      fill(document.getElementById('filter-procedure'), new Option('Todos los trámites', 'all', true, true));
    }

    let budgetDatabase = [];

    function loadStoredAppData() {
      loadUserTariffs();
      try {
        const storedConfig = JSON.parse(localStorage.getItem(STORAGE_KEYS.config));
        if (storedConfig && typeof storedConfig === 'object') {
          Object.assign(GESTOR_CONFIG, storedConfig);
        }
        clearSampleConfigValues();

        migrateLegacyUserKey(STORAGE_KEYS.budgets);
        const budgetKey = STORAGE_KEYS.budgets;
        const storedBudgets = JSON.parse(localStorage.getItem(budgetKey));
        if (Array.isArray(storedBudgets)) {
          budgetDatabase = storedBudgets;
        }
      } catch (error) {
        console.warn('No se pudieron restaurar los datos locales:', error);
      }
    }

    function persistBudgets() {
      try {
        const budgetKey = STORAGE_KEYS.budgets;
        localStorage.setItem(budgetKey, JSON.stringify(budgetDatabase));
      } catch (error) {
        console.error('No se pudieron guardar los presupuestos localmente:', error);
        showToast('No se pudo guardar una copia local.', 'error');
      }
    }

    function persistConfig() {
      try {
        localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(GESTOR_CONFIG));
      } catch (error) {
        console.error('No se pudo guardar la configuración:', error);
      }
    }

    function generateBudgetId() {
      const year = new Date().getFullYear();
      const sequenceKeys = budgetDatabase
        .map(item => String(item.id || '').match(/^PRE-(\d{4})-(\d+)$/))
        .filter(match => match && Number(match[1]) === year)
        .map(match => Number(match[2]));
      let nextSequence = Math.max(0, ...sequenceKeys) + 1;
      let id = `PRE-${year}-${String(nextSequence).padStart(4, '0')}`;
      while (budgetDatabase.some(item => item.id === id)) {
        id = `PRE-${year}-${String(++nextSequence).padStart(4, '0')}`;
      }
      return id;
    }

    function getMaxVehicleYear() {
      // Los modelos del año siguiente se comercializan desde el segundo semestre.
      return new Date().getFullYear() + 1;
    }

    function computeCosts(input) {
      const nonNeg = value => Math.max(0, Number.isFinite(value) ? value : 0);
      const valuation = nonNeg(input.valuation);
      const dnrpaRate = Math.min(100, nonNeg(input.dnrpaRate));
      const dgrRate = Math.min(100, nonNeg(input.dgrRate));
      const formsFixed = nonNeg(input.formsFixed);
      const f12 = nonNeg(input.f12);
      const acor = nonNeg(input.acor);
      const honorarioBase = nonNeg(input.honorarioBase);
      const complexityFactor = Number.isFinite(input.complexityFactor) && input.complexityFactor > 0
        ? input.complexityFactor : 1;

      const dnrpaAmt = Math.round(valuation * dnrpaRate / 100);
      const dgrAmt = Math.round(valuation * dgrRate / 100);
      const subtotalRegistral = dnrpaAmt + dgrAmt + formsFixed + f12 + acor;
      const honorariosTotal = Math.round(honorarioBase * complexityFactor);
      const totalGeneral = subtotalRegistral + honorariosTotal;

      let anticipoAmt;
      let anticipoLabel;
      if (input.anticipoType === 'gastos') {
        anticipoAmt = subtotalRegistral;
        anticipoLabel = `Anticipo 100% Gastos: $${formatCurrency(anticipoAmt)}`;
      } else if (input.anticipoType === '50percent') {
        anticipoAmt = Math.round(totalGeneral * 0.5);
        anticipoLabel = `Anticipo 50% Total: $${formatCurrency(anticipoAmt)}`;
      } else {
        anticipoAmt = Math.round(subtotalRegistral + honorariosTotal * 0.5);
        anticipoLabel = `Anticipo Gastos + 50% Hon.: $${formatCurrency(anticipoAmt)}`;
      }

      return {
        valuation, dnrpaRate, dgrRate, formsFixed, f12, acor, honorarioBase, complexityFactor,
        dnrpaAmt, dgrAmt, subtotalRegistral, honorariosTotal, totalGeneral, anticipoAmt, anticipoLabel
      };
    }

    function validateBudgetData(data) {
      const errors = [];
      if (!data.clientName || data.clientName === 'Cliente') errors.push('nombre del cliente');
      if (!data.clientDni || data.clientDni === '-') errors.push('DNI/CUIT');
      if (!data.clientProvince) errors.push('provincia');
      if (!data.clientCity) errors.push('localidad/municipio');
      // Algunos trámites no llevan patente (0 km) o no son sobre un vehículo (informes nominales,
      // anotaciones personales); la valuación solo hace falta si hay arancel o sellos porcentuales.
      const tramite = getProcedure(data.procedureKey);
      if (tramite.needsVehicle !== false) {
        if (!Number.isInteger(Number(data.vehicleYear)) ||
            Number(data.vehicleYear) < 1900 ||
            Number(data.vehicleYear) > getMaxVehicleYear()) errors.push('año/modelo');
        if (!data.vehicleType) errors.push('tipo de vehículo');
        if (tramite.needsDominio !== false &&
            (!data.vehicleDominio || data.vehicleDominio === 'SIN DOM')) errors.push('dominio del vehículo');
        if (!data.vehicleModel || data.vehicleModel === 'Vehículo sin especificar') errors.push('modelo del vehículo');
      }
      const needsValuation = Number(data.dnrpaRate) > 0 || Number(data.dgrRate) > 0;
      if (needsValuation && (!data.vehicleValuation || data.vehicleValuation <= 0)) errors.push('valuación');
      const email = String(data.clientEmail || '').trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('email válido');
      return errors;
    }

    const FIELD_BY_ERROR = {
      'nombre del cliente': 'client-name',
      'DNI/CUIT': 'client-dni',
      'provincia': 'client-province',
      'localidad/municipio': 'client-city',
      'año/modelo': 'vehicle-year',
      'tipo de vehículo': 'vehicle-type',
      'dominio del vehículo': 'vehicle-dominio',
      'modelo del vehículo': 'vehicle-model',
      'valuación': 'vehicle-valuation',
      'email válido': 'client-email'
    };

    function markInvalidFields(errors) {
      const invalidIds = new Set(errors.map(error => FIELD_BY_ERROR[error]).filter(Boolean));
      Object.values(FIELD_BY_ERROR).forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (invalidIds.has(id)) {
          el.setAttribute('aria-invalid', 'true');
        } else {
          el.removeAttribute('aria-invalid');
        }
      });
    }

    function escapeHtml(value) {
      return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
    }

    let currentDocStatus = {};
    let activeBudgetId = "PRE-2026-0040";
    let autoSaveTimer = null;

    let docExportConfig = {
      paperSize: 'a4',
      orientation: 'portrait',
      showHeader: true,
      showBreakdown: true,
      showFees: true,
      showDocs: true,
      showAnticipo: true,
      validityDays: 10,
      customNotes: '',
      autoSave: true
    };

    async function initLocalData() {
      migrateLegacyUserKey(STORAGE_KEYS.draft);
      loadStoredAppData();
      // El id inicial es fijo: si ya existe un presupuesto con ese id, se genera uno libre
      // para no sobrescribirlo con un borrador nuevo.
      if (budgetDatabase.some(b => b.id === activeBudgetId)) activeBudgetId = generateBudgetId();
      await restoreDraft();
      recalcAndRender();
      renderRecentBudgetsBar();
      renderHistoryTable();
      updateBadgeCount();
    }

    function triggerFormUpdate() {
      recalcAndRender();
      persistDraft();

      // Auto-save debounce (1.2 seconds of idle typing)
      clearTimeout(autoSaveTimer);
      const pill = document.getElementById('auto-save-pill');
      const timeSpan = document.getElementById('auto-save-time');
      if (pill && timeSpan) {
        pill.className = "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1";
        timeSpan.textContent = "Guardando...";
      }

      autoSaveTimer = setTimeout(() => {
        saveCurrentBudget(true); // silent auto-save
      }, 1200);
    }

    // Montos del presupuesto que también se guardan en el borrador.
    const DRAFT_COST_FIELDS = [
      'tax-dnrpa-rate', 'tax-dgr-rate', 'cost-forms-fixed', 'cost-f12-verif', 'cost-acor-tax',
      'honorario-base', 'honorario-complexity', 'anticipo-type'
    ];

    function persistDraft() {
      try {
        const draftKey = STORAGE_KEYS.draft;
        const fields = [
          'client-name', 'client-dni', 'client-phone', 'client-email',
          'client-province', 'client-city',
          'client-seccional', 'procedure-type', 'vehicle-dominio', 'vehicle-model',
          'vehicle-year', 'vehicle-type', 'vehicle-origin', 'vehicle-valuation',
          ...DRAFT_COST_FIELDS
        ];
        const draft = {};
        fields.forEach(id => {
          const element = document.getElementById(id);
          if (element) draft[id] = element.value;
        });
        draft.docStatus = { ...currentDocStatus };
        localStorage.setItem(draftKey, JSON.stringify(draft));
      } catch (error) {
        console.warn('No se pudo guardar el borrador local:', error);
      }
    }

    function populateVehicleYearOptions(selectedYear = '') {
      const select = document.getElementById('vehicle-year');
      select.replaceChildren();

      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Seleccionar año';
      select.appendChild(placeholder);

      for (let year = 1900; year <= getMaxVehicleYear(); year++) {
        const option = document.createElement('option');
        option.value = String(year);
        option.textContent = String(year);
        select.appendChild(option);
      }

      select.value = String(selectedYear || '');
    }

    let localityRequestId = 0;
    let seccionalRequestId = 0;
    let registryDirectory = null;
    const REGISTRY_DIRECTORY_CACHE_KEY = 'gestoria_dnrpa_registros_v1';

    async function loadRegistryDirectory() {
      if (registryDirectory) return registryDirectory;

      let cachedOffices = null;
      try {
        const cached = JSON.parse(localStorage.getItem(REGISTRY_DIRECTORY_CACHE_KEY) || 'null');
        if (Array.isArray(cached)) cachedOffices = cached;
      } catch (error) {
        console.warn('No se pudo leer la caché de registros seccionales:', error);
      }

      try {
        const response = await fetch('./registros-seccionales.json');
        if (!response.ok) throw new Error(`El directorio DNRPA respondió ${response.status}`);
        const directory = await response.json();
        if (!Array.isArray(directory.offices)) {
          throw new Error('El directorio DNRPA tiene un formato inválido.');
        }
        registryDirectory = directory.offices;
        try {
          localStorage.setItem(REGISTRY_DIRECTORY_CACHE_KEY, JSON.stringify(registryDirectory));
        } catch (error) {
          console.warn('No se pudo guardar la caché de registros seccionales:', error);
        }
      } catch (error) {
        console.warn('No se pudo cargar el directorio DNRPA:', error);
        if (!cachedOffices) throw error;
        registryDirectory = cachedOffices;
        showToast('Sin conexión: se muestran los registros seccionales guardados.', 'info');
      }

      return registryDirectory;
    }

    function normalizeDirectoryText(value) {
      return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/gi, ' ')
        .trim()
        .toLocaleUpperCase('es');
    }

    function getLocalSeccionales(province, locality) {
      if (!province || !locality || !Array.isArray(registryDirectory)) return [];
      const normalizedProvince = normalizeDirectoryText(province);
      const normalizedLocality = normalizeDirectoryText(locality);
      const isCaba = normalizedProvince === normalizeDirectoryText('Ciudad Autónoma de Buenos Aires');

      return registryDirectory
        .filter(office =>
          normalizeDirectoryText(office.province) === normalizedProvince &&
          normalizeDirectoryText(office.locality) ===
            (isCaba ? 'CABA' : normalizedLocality)
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }

    // Muchas localidades no tienen un registro con su nombre en el directorio de la
    // DNRPA: para esos casos se ofrecen todos los de la provincia.
    function getProvinceSeccionales(province) {
      if (!province || !Array.isArray(registryDirectory)) return [];
      const normalizedProvince = normalizeDirectoryText(province);
      return registryDirectory
        .filter(office => normalizeDirectoryText(office.province) === normalizedProvince)
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    }

    function seccionalLabel(office) {
      const hasLocality = normalizeDirectoryText(office.name)
        .includes(normalizeDirectoryText(office.locality));
      return hasLocality ? office.name : `${office.name} (${office.locality})`;
    }

    function renderSeccionalOptions(province, locality, selectedSeccional = '') {
      const select = document.getElementById('client-seccional');
      const localOffices = getLocalSeccionales(province, locality);
      const fromProvince = Boolean(province && locality && !localOffices.length);
      const offices = fromProvince ? getProvinceSeccionales(province) : localOffices;
      select.replaceChildren();

      const placeholder = document.createElement('option');
      placeholder.value = '';
      if (fromProvince && !offices.length) {
        placeholder.textContent = 'No se pudo cargar la lista de registros';
      } else {
        placeholder.textContent = fromProvince
          ? 'Elegir otro registro de la provincia'
          : 'Seleccionar registro';
      }
      select.appendChild(placeholder);

      const selectedMatch = offices.find(
        office => normalizeDirectoryText(office.name) === normalizeDirectoryText(selectedSeccional)
      );
      if (selectedSeccional && !selectedMatch) {
        const savedOption = document.createElement('option');
        savedOption.value = selectedSeccional;
        savedOption.textContent = `${selectedSeccional} (guardado)`;
        select.appendChild(savedOption);
      }

      let optionsParent = select;
      if (fromProvince && offices.length) {
        optionsParent = document.createElement('optgroup');
        optionsParent.label = `Otros registros de ${province}`;
        select.appendChild(optionsParent);
      }
      offices.forEach(office => {
        const option = document.createElement('option');
        option.value = office.name;
        option.textContent = fromProvince ? seccionalLabel(office) : office.name;
        optionsParent.appendChild(option);
      });

      const hint = document.getElementById('client-seccional-hint');
      const showHint = fromProvince && offices.length > 0;
      hint.textContent = showHint
        ? `No encontramos un registro publicado con el nombre «${locality}». Estos son los demás de la provincia: confirmá cuál corresponde.`
        : '';
      hint.classList.toggle('hidden', !showHint);

      select.value = selectedMatch?.name || selectedSeccional || '';
      select.disabled = !province || !locality;
    }

    async function loadSeccionalOptions(province, locality, selectedSeccional = '') {
      const requestId = ++seccionalRequestId;
      if (!province || !locality) {
        renderSeccionalOptions(province, locality, selectedSeccional);
        return;
      }

      try {
        await loadRegistryDirectory();
      } catch (error) {
        console.error('No se pudo cargar la lista de registros seccionales:', error);
        showToast('No se pudo cargar la lista de registros seccionales.', 'error');
      }
      if (requestId !== seccionalRequestId ||
          document.getElementById('client-province').value !== province ||
          document.getElementById('client-city').value !== locality) return;
      renderSeccionalOptions(province, locality, selectedSeccional);
    }

    function renderLocalityOptions(localities, selectedLocality = '') {
      const select = document.getElementById('client-city');
      select.replaceChildren();

      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Seleccionar localidad';
      select.appendChild(placeholder);

      const selectedMatch = localities.find(
        item => item.nombre.toLocaleLowerCase('es') === selectedLocality.toLocaleLowerCase('es')
      );
      const hasSelected = Boolean(selectedMatch);
      if (selectedLocality && !hasSelected) {
        const savedOption = document.createElement('option');
        savedOption.value = selectedLocality;
        savedOption.textContent = `${selectedLocality} (guardada)`;
        select.appendChild(savedOption);
      }

      localities.forEach(item => {
        const option = document.createElement('option');
        option.value = item.nombre;
        option.textContent = item.nombre;
        select.appendChild(option);
      });

      select.value = selectedMatch?.nombre || selectedLocality || '';
      select.disabled = false;
    }

    async function loadLocalities(province, selectedLocality = '') {
      const select = document.getElementById('client-city');
      const requestId = ++localityRequestId;
      if (!province) {
        renderLocalityOptions([], selectedLocality);
        return;
      }

      const cacheKey = `georef_localities_${province}`;
      let cachedLocalities = [];
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        if (Array.isArray(cached)) cachedLocalities = cached;
      } catch (error) {
        console.warn('No se pudo leer la caché de localidades:', error);
      }

      if (cachedLocalities.length) {
        renderLocalityOptions(cachedLocalities, selectedLocality);
      } else {
        select.replaceChildren();
        const loadingOption = document.createElement('option');
        loadingOption.textContent = 'Cargando localidades...';
        select.appendChild(loadingOption);
        select.disabled = true;
      }

      try {
        const url = `https://apis.datos.gob.ar/georef/api/localidades?provincia=${encodeURIComponent(province)}&campos=id,nombre&max=5000`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Georef respondió ${response.status}`);
        const data = await response.json();
        const localities = (data.localidades || [])
          .map(item => ({ id: item.id, nombre: item.nombre }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        if (!localities.length) throw new Error('La API no devolvió localidades para la provincia.');
        try {
          localStorage.setItem(cacheKey, JSON.stringify(localities));
        } catch (cacheError) {
          console.warn('No se pudo guardar la caché de localidades:', cacheError);
        }

        if (requestId === localityRequestId &&
            document.getElementById('client-province').value === province) {
          const currentLocality = document.getElementById('client-city').value;
          const localityToKeep = selectedLocality || localities.find(
            item => item.nombre.toLocaleLowerCase('es') === currentLocality.toLocaleLowerCase('es')
          )?.nombre || '';
          renderLocalityOptions(localities, localityToKeep);
        }
      } catch (error) {
        console.warn(`No se pudieron cargar localidades de ${province}:`, error);
        if (requestId !== localityRequestId ||
            document.getElementById('client-province').value !== province) return;
        if (cachedLocalities.length) {
          showToast('Sin conexión: se muestran las localidades guardadas.', 'info');
        } else {
          renderLocalityOptions([], selectedLocality);
          select.disabled = true;
          showToast('No se pudo cargar la lista de localidades. Revisá la conexión e intentá de nuevo.', 'error');
        }
      }
    }

    function onProvinceChange() {
      const province = document.getElementById('client-province').value;
      seccionalRequestId++;
      renderSeccionalOptions('', '', '');
      loadLocalities(province);
      triggerFormUpdate();
    }

    async function onLocalityChange() {
      await loadSeccionalOptions(
        document.getElementById('client-province').value,
        document.getElementById('client-city').value
      );
      triggerFormUpdate();
    }

    async function restoreDraft() {
      try {
        const draftKey = STORAGE_KEYS.draft;
        const draft = JSON.parse(localStorage.getItem(draftKey));
        if (!draft) return;
        const province = draft['client-province'] || '';
        const selectedLocality = draft['client-city'] || '';
        const selectedSeccional = draft['client-seccional'] || '';
        Object.entries(draft)
          .filter(([id]) => id !== 'client-city' && id !== 'client-seccional' && id !== 'docStatus')
          .forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element && typeof value === 'string') element.value = value;
          });

        // La lista de documentos y los montos dependen del trámite del borrador.
        const procedure = document.getElementById('procedure-type').value;
        initChecklist(procedure);
        if (draft.docStatus && typeof draft.docStatus === 'object') {
          Object.entries(draft.docStatus).forEach(([docId, state]) => {
            if (Object.prototype.hasOwnProperty.call(currentDocStatus, docId) &&
                ['recibido', 'pendiente', 'no_aplica'].includes(state)) {
              setDocState(docId, state);
            }
          });
        }
        // Los borradores de versiones anteriores no guardaban los montos.
        if (!DRAFT_COST_FIELDS.some(id => id in draft)) applyProcedureCosts(procedure);
        if (province) {
          await loadLocalities(province, selectedLocality);
        } else if (selectedLocality) {
          renderLocalityOptions([], selectedLocality);
        }
        await loadSeccionalOptions(province, selectedLocality, selectedSeccional);
      } catch (error) {
        console.warn('No se pudo recuperar el borrador local:', error);
      }
    }

    async function saveCurrentBudget(isAuto = false) {
      const data = recalcAndRender();

      const validationErrors = validateBudgetData(data);
      markInvalidFields(validationErrors);
      if (validationErrors.length > 0) {
        if (!isAuto) {
          showToast(`Complete: ${validationErrors.join(', ')}.`, 'error');
        }
        return;
      }

      const checklistItems = [];
      const docs = getProcedureDocuments(data.procedureKey);
      docs.forEach(d => {
        checklistItems.push({
          id: d.id,
          name: d.name,
          status: currentDocStatus[d.id] || 'pendiente'
        });
      });

      const now = new Date();
      const currentIso = now.toISOString();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const newBudget = {
        id: activeBudgetId,
        date: currentIso.split('T')[0],
        updatedAt: currentIso,
        status: document.getElementById('budget-status-pill').textContent || "Pendiente",
        client: {
          name: data.clientName,
          dni: data.clientDni,
          phone: data.clientPhone,
          email: data.clientEmail,
          city: data.clientCity,
          province: data.clientProvince,
          seccional: data.clientSeccional
        },
        vehicle: {
          dominio: data.vehicleDominio,
          model: data.vehicleModel,
          year: data.vehicleYear,
          type: data.vehicleType,
          origin: data.vehicleOrigin,
          valuation: data.vehicleValuation
        },
        procedure: data.procedureKey,
        procedureName: data.procedureText,
        costs: {
          dnrpaRate: data.dnrpaRate,
          dgrRate: data.dgrRate,
          dnrpaAmt: data.dnrpaAmt,
          dgrAmt: data.dgrAmt,
          formsFixed: data.costFormsFixed,
          f12Verif: data.costF12,
          acorTax: data.costAcor,
          subtotalRegistral: data.subtotalRegistral,
          honorarioBase: data.honorarioBase,
          complexityFactor: data.complexityFactor,
          honorariosTotal: data.honorariosTotal,
          totalGeneral: data.totalGeneral,
          anticipo: data.anticipoAmt
        },
        checklist: checklistItems
      };

      // Check if already in array
      const existingIndex = budgetDatabase.findIndex(b => b.id === activeBudgetId);
      if (existingIndex >= 0) {
        budgetDatabase[existingIndex] = newBudget;
      } else {
        budgetDatabase.unshift(newBudget);
      }

      persistBudgets();

      // Update UI Indicator
      const pill = document.getElementById('auto-save-pill');
      const timeSpan = document.getElementById('auto-save-time');
      if (pill && timeSpan) {
        pill.className = "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1";
        timeSpan.textContent = `Auto-guardado (${timeStr})`;
      }

      if (!isAuto) {
        showToast(`Presupuesto #${activeBudgetId} guardado correctamente.`, "success");
      }

      renderRecentBudgetsBar();
      renderHistoryTable();
      updateBadgeCount();
    }

    function manualSaveCurrentBudget() {
      saveCurrentBudget(false);
    }

    function createNewBudgetDraft() {
      saveCurrentBudget(true); // Save current one first so no progress is lost
      activeBudgetId = generateBudgetId();
      document.getElementById('preview-budget-id').textContent = `#${activeBudgetId}`;
      document.getElementById('client-name').value = '';
      document.getElementById('client-dni').value = '';
      document.getElementById('client-phone').value = '';
      document.getElementById('client-email').value = '';
      document.getElementById('client-province').value = '';
      loadLocalities('', '');
      seccionalRequestId++;
      renderSeccionalOptions('', '', '');
      document.getElementById('vehicle-dominio').value = '';
      document.getElementById('vehicle-model').value = '';
      document.getElementById('vehicle-year').value = '';
      document.getElementById('vehicle-type').value = '';
      document.getElementById('vehicle-valuation').value = '';
      document.getElementById('budget-status-pill').textContent = 'Borrador';
      // Los montos vuelven a los del trámite: no se arrastran los del presupuesto anterior.
      const procedure = document.getElementById('procedure-type').value;
      applyProcedureCosts(procedure);
      document.getElementById('honorario-complexity').value = '1.0';
      initChecklist(procedure);
      recalcAndRender();
      showToast(`Nuevo presupuesto en blanco #${activeBudgetId} iniciado.`, "info");
    }

    function renderRecentBudgetsBar() {
      const container = document.getElementById('recent-budgets-chips');
      const countLabel = document.getElementById('recent-count-label');
      if (!container) return;

      container.innerHTML = '';
      if (countLabel) countLabel.textContent = budgetDatabase.length;

      if (budgetDatabase.length === 0) {
        container.innerHTML = `<span class="text-[11px] text-slate-400 italic">No hay presupuestos guardados aún.</span>`;
        return;
      }

      // Display up to 4 most recent
      const recents = budgetDatabase.slice(0, 4);
      recents.forEach(b => {
        const chip = document.createElement('div');
        chip.className = `flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition shrink-0 ${b.id === activeBudgetId ? 'bg-brand-50 border-brand-300 text-brand-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'}`;
        chip.innerHTML = `
          <span class="font-mono font-bold uppercase text-[10px] bg-white px-1 py-0.2 rounded border border-slate-200">${escapeHtml(b.vehicle?.dominio || 'S/D')}</span>
          <span class="truncate max-w-[100px] text-[11px]">${escapeHtml((b.client?.name || '').split(' ')[0])}</span>
          <span class="text-emerald-700 font-bold text-[11px]">$${formatCurrency(b.costs.totalGeneral)}</span>
          <button onclick="event.stopPropagation(); openQuickViewModal('${b.id}')" title="Ver comprobante guardado" class="ml-1 text-slate-400 hover:text-brand-600">
            <i class="fa-solid fa-eye text-[10px]"></i>
          </button>
        `;
        chip.onclick = () => loadBudgetIntoForm(b.id);
        container.appendChild(chip);
      });
    }

    function openQuickViewModal(id) {
      const b = budgetDatabase.find(x => x.id === id);
      if (!b) return;

      const modal = document.getElementById('quick-view-modal');
      const title = document.getElementById('qv-title');
      const subtitle = document.getElementById('qv-subtitle');
      const body = document.getElementById('qv-body');
      const actionsBar = document.getElementById('qv-actions-bar');

      title.textContent = `Presupuesto #${b.id}`;
      subtitle.textContent = `Guardado: ${b.date} • ${b.vehicle.dominio} - ${b.vehicle.model}`;

      let docRowsHtml = '';
      if (b.checklist && b.checklist.length > 0) {
        docRowsHtml = b.checklist.map(d => {
          let badge = `<span class="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 text-[10px] font-semibold">Pendiente</span>`;
          if (d.status === 'recibido') {
            badge = `<span class="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 text-[10px] font-semibold">Recibido</span>`;
          } else if (d.status === 'no_aplica') {
            badge = `<span class="text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200 text-[10px]">N/A</span>`;
          }
          return `<div class="flex items-center justify-between py-1 border-b border-slate-100 text-[11px]">
            <span class="text-slate-700">${escapeHtml(d.name)}</span>
            ${badge}
          </div>`;
        }).join('');
      }

      body.innerHTML = `
        <!-- Client and Auto Info -->
        <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <div>
            <span class="text-[10px] font-bold text-slate-400 uppercase block">Cliente</span>
            <strong class="text-slate-900 block text-xs truncate">${escapeHtml(b.client.name)}</strong>
            <span class="text-slate-500 block text-[11px]">${escapeHtml(b.client.phone)}</span>
            <span class="text-slate-500 block text-[11px]">${escapeHtml([b.client.city, b.client.province].filter(Boolean).join(', '))}</span>
          </div>
          <div>
            <span class="text-[10px] font-bold text-slate-400 uppercase block">Automotor</span>
            <strong class="text-slate-900 block text-xs truncate">${escapeHtml(b.vehicle.model)}${b.vehicle.type ? ` • ${escapeHtml(b.vehicle.type)}` : ''}</strong>
            <span class="font-mono font-bold bg-white px-1.5 py-0.5 rounded border inline-block text-[11px] mt-0.5">${escapeHtml(b.vehicle.dominio)}</span>
            <span class="text-slate-500 block text-[11px] mt-0.5">Valuación: $${formatCurrency(b.vehicle.valuation)}</span>
          </div>
        </div>

        <!-- Breakdown Details -->
        <div class="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200">
          <div class="flex justify-between py-1 border-b border-slate-100">
            <span class="text-slate-600">Arancel DNRPA (${b.costs.dnrpaRate}%):</span>
            <span class="font-semibold text-slate-800">$${formatCurrency(b.costs.dnrpaAmt)}</span>
          </div>
          <div class="flex justify-between py-1 border-b border-slate-100">
            <span class="text-slate-600">Sellos DGR Corrientes (${b.costs.dgrRate}%):</span>
            <span class="font-semibold text-slate-800">$${formatCurrency(b.costs.dgrAmt)}</span>
          </div>
          <div class="flex justify-between py-1 border-b border-slate-100">
            <span class="text-slate-600">Formularios / Verificación F-12 / ACOR:</span>
            <span class="font-semibold text-slate-800">$${formatCurrency(b.costs.formsFixed + b.costs.f12Verif + b.costs.acorTax)}</span>
          </div>
          <div class="flex justify-between py-1.5 font-bold text-slate-900 bg-slate-50 px-2 rounded">
            <span>Subtotal Tasas & Registrales:</span>
            <span>$${formatCurrency(b.costs.subtotalRegistral)}</span>
          </div>
          <div class="flex justify-between py-1.5 font-bold text-blue-900 bg-blue-50 px-2 rounded">
            <span>Honorarios de Gestoría:</span>
            <span>$${formatCurrency(b.costs.honorariosTotal)}</span>
          </div>
          <div class="flex justify-between py-2 font-extrabold text-white bg-slate-900 px-3 rounded-xl mt-2">
            <span>TOTAL GENERAL:</span>
            <span class="text-emerald-400 text-sm">$${formatCurrency(b.costs.totalGeneral)}</span>
          </div>
        </div>

        <!-- Documents -->
        <div class="bg-white p-3 rounded-xl border border-slate-200">
          <h4 class="font-bold text-slate-800 text-[11px] mb-2 uppercase">Control Documental Registrado</h4>
          ${docRowsHtml}
        </div>
      `;

      actionsBar.innerHTML = `
        <button onclick="sendDatabaseWhatsApp('${b.id}')" class="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5">
          <i class="fa-brands fa-whatsapp"></i> Reenviar WhatsApp
        </button>
        <button onclick="closeQuickViewModal(); loadBudgetIntoForm('${b.id}')" class="px-3 py-1.5 text-xs font-semibold rounded-lg bg-brand-600 hover:bg-brand-500 text-white flex items-center gap-1.5">
          <i class="fa-solid fa-pen-to-square"></i> Cargar al Editor
        </button>
      `;

      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeQuickViewModal() {
      const modal = document.getElementById('quick-view-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function initChecklist(procedureKey) {
      const container = document.getElementById('document-checklist-container');
      container.innerHTML = '';
      currentDocStatus = {};

      const docs = getProcedureDocuments(procedureKey);

      docs.forEach(item => {
        currentDocStatus[item.id] = item.default ? 'recibido' : 'pendiente';

        const row = document.createElement('div');
        row.className = "flex flex-col sm:flex-row sm:items-center justify-between p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200 transition hover:bg-slate-100/90 gap-2";
        row.innerHTML = `
          <span class="text-xs font-medium text-slate-700 leading-snug">${item.name}</span>
          <div class="grid grid-cols-3 sm:flex items-center gap-1.5 shrink-0 w-full sm:w-auto">
            <button type="button" onclick="setDocState('${item.id}', 'recibido')" id="btn-doc-${item.id}-recibido" class="py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition ${currentDocStatus[item.id] === 'recibido' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}">
              <i class="fa-solid fa-check text-[10px]"></i> <span>Recibido</span>
            </button>
            <button type="button" onclick="setDocState('${item.id}', 'pendiente')" id="btn-doc-${item.id}-pendiente" class="py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition ${currentDocStatus[item.id] === 'pendiente' ? 'bg-amber-500 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}">
              <i class="fa-solid fa-clock text-[10px]"></i> <span>Pendiente</span>
            </button>
            <button type="button" onclick="setDocState('${item.id}', 'no_aplica')" id="btn-doc-${item.id}-no_aplica" class="py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition ${currentDocStatus[item.id] === 'no_aplica' ? 'bg-slate-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}">
              <span>N/A</span>
            </button>
          </div>
        `;
        container.appendChild(row);
      });

      updateDocBadge();
    }

    function setDocState(docId, state) {
      currentDocStatus[docId] = state;
      const states = ['recibido', 'pendiente', 'no_aplica'];
      states.forEach(s => {
        const btn = document.getElementById(`btn-doc-${docId}-${s}`);
        if (!btn) return;
        if (s === state) {
          if (s === 'recibido') btn.className = 'py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition bg-emerald-600 text-white shadow-xs';
          if (s === 'pendiente') btn.className = 'py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition bg-amber-500 text-white shadow-xs';
          if (s === 'no_aplica') btn.className = 'py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition bg-slate-600 text-white shadow-xs';
        } else {
          btn.className = 'py-1.5 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition bg-white text-slate-600 border border-slate-200 hover:bg-slate-100';
        }
      });
      updateDocBadge();
      triggerFormUpdate();
    }

    function updateDocBadge() {
      const keys = Object.keys(currentDocStatus);
      const total = keys.filter(k => currentDocStatus[k] !== 'no_aplica').length;
      const recibidos = keys.filter(k => currentDocStatus[k] === 'recibido').length;
      const badge = document.getElementById('doc-progress-badge');
      if (!badge) return;
      badge.textContent = `${recibidos} de ${total} Entregados`;
      if (recibidos === total && total > 0) {
        badge.className = "text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800";
      } else {
        badge.className = "text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800";
      }
    }

    function onProcedureChange() {
      const procedure = document.getElementById('procedure-type').value;
      initChecklist(procedure);
      applyProcedureCosts(procedure);
      triggerFormUpdate();
    }

    function onOriginChange() {
      const origin = document.getElementById('vehicle-origin').value;
      const procedure = document.getElementById('procedure-type').value;
      if (getCostProfile(procedure).porcentual) {
        document.getElementById('tax-dnrpa-rate').value = getDnrpaRateForOrigin(origin);
      }
      triggerFormUpdate();
    }

    function resetTariffsToDefault() {
      applyProcedureCosts(document.getElementById('procedure-type').value);
      document.getElementById('honorario-complexity').value = "1.0";
      showToast("Valores del trámite restablecidos.", "info");
      triggerFormUpdate();
    }

    function recalcAndRender() {
      renderTariffStatus();
      const clientName = document.getElementById('client-name').value || "Cliente";
      const clientDni = document.getElementById('client-dni').value || "-";
      const clientPhone = document.getElementById('client-phone').value || "-";
      const clientCity = document.getElementById('client-city').value;
      const clientProvince = document.getElementById('client-province').value;
      const clientSeccional = document.getElementById('client-seccional').value || "-";

      const vehicleDominio = (document.getElementById('vehicle-dominio').value || "SIN DOM").toUpperCase();
      const vehicleModel = document.getElementById('vehicle-model').value || "Vehículo sin especificar";
      const vehicleYear = document.getElementById('vehicle-year').value;
      const vehicleType = document.getElementById('vehicle-type').value;
      const vehicleOrigin = document.getElementById('vehicle-origin').value;
      const vehicleValuation = parseFloat(document.getElementById('vehicle-valuation').value) || 0;

      const procedureKey = document.getElementById('procedure-type').value;
      const procedureText = document.getElementById('procedure-type').selectedOptions[0].text;

      const dnrpaRate = parseFloat(document.getElementById('tax-dnrpa-rate').value) || 0;
      const dgrRate = parseFloat(document.getElementById('tax-dgr-rate').value) || 0;

      const costFormsFixed = parseFloat(document.getElementById('cost-forms-fixed').value) || 0;
      const costF12 = parseFloat(document.getElementById('cost-f12-verif').value) || 0;
      const costAcor = parseFloat(document.getElementById('cost-acor-tax').value) || 0;

      const honorarioBase = parseFloat(document.getElementById('honorario-base').value) || 0;
      const complexityFactor = parseFloat(document.getElementById('honorario-complexity').value) || 1.0;
      const clientEmail = document.getElementById('client-email').value.trim();

      const anticipoType = document.getElementById('anticipo-type').value;
      const {
        dnrpaAmt, dgrAmt, subtotalRegistral, honorariosTotal, totalGeneral, anticipoAmt, anticipoLabel
      } = computeCosts({
        valuation: vehicleValuation, dnrpaRate, dgrRate,
        formsFixed: costFormsFixed, f12: costF12, acor: costAcor,
        honorarioBase, complexityFactor, anticipoType
      });

      document.getElementById('val-dnrpa-calculated').textContent = `$${formatCurrency(dnrpaAmt)}`;
      document.getElementById('val-dgr-calculated').textContent = `$${formatCurrency(dgrAmt)}`;
      document.getElementById('val-anticipo').textContent = `$${formatCurrency(anticipoAmt)}`;

      document.getElementById('kpi-subtotal-registral').textContent = `$${formatCurrency(subtotalRegistral)}`;
      document.getElementById('kpi-dgr-corrientes').textContent = `$${formatCurrency(dgrAmt)}`;
      document.getElementById('kpi-honorarios').textContent = `$${formatCurrency(honorariosTotal)}`;
      document.getElementById('kpi-total-general').textContent = `$${formatCurrency(totalGeneral)}`;

      const mobileTotalEl = document.getElementById('mobile-bottom-total');
      if (mobileTotalEl) {
        mobileTotalEl.textContent = `$${formatCurrency(totalGeneral)}`;
      }

      // Sin valuación, el arancel y los sellos dan $0: el total queda marcado como incompleto.
      const valuationMissing = vehicleValuation <= 0 && (dnrpaRate > 0 || dgrRate > 0);
      const kpiTotalEl = document.getElementById('kpi-total-general');
      kpiTotalEl.classList.toggle('text-emerald-600', !valuationMissing);
      kpiTotalEl.classList.toggle('text-amber-600', valuationMissing);
      document.getElementById('kpi-total-label').textContent =
        valuationMissing ? 'Total incompleto' : 'Total General';
      if (mobileTotalEl) {
        mobileTotalEl.classList.toggle('text-emerald-400', !valuationMissing);
        mobileTotalEl.classList.toggle('text-amber-300', valuationMissing);
      }
      const mobileLabelEl = document.getElementById('mobile-total-label');
      if (mobileLabelEl) {
        mobileLabelEl.textContent = valuationMissing ? 'Falta valuación' : 'Total Estimado';
        mobileLabelEl.classList.toggle('text-amber-300', valuationMissing);
        mobileLabelEl.classList.toggle('text-slate-400', !valuationMissing);
      }
      document.getElementById('valuation-missing-warning').classList.toggle('hidden', !valuationMissing);

      const configComplete = isConfigComplete();
      document.getElementById('preview-company-name').textContent =
        GESTOR_CONFIG.studioName || GESTOR_CONFIG.gestorName || 'Tu estudio';
      const mandatarioInfo = document.getElementById('preview-mandatario-info');
      // Sin nombre de estudio, el nombre del mandatario ya va como título y no se repite.
      const mandatarioParts = GESTOR_CONFIG.studioName
        ? [GESTOR_CONFIG.gestorName, GESTOR_CONFIG.matricula]
        : [GESTOR_CONFIG.matricula || 'Mandatario del Automotor'];
      mandatarioInfo.textContent = configComplete
        ? mandatarioParts.filter(Boolean).join(' • ')
        : 'Faltan tus datos: tocá el engranaje para cargarlos';
      mandatarioInfo.classList.toggle('text-amber-700', !configComplete);
      mandatarioInfo.classList.toggle('text-slate-500', configComplete);
      document.getElementById('preview-contact-line').textContent =
        [GESTOR_CONFIG.address, GESTOR_CONFIG.phone ? `Contacto: ${GESTOR_CONFIG.phone}` : '']
          .filter(Boolean).join(' • ');

      document.getElementById('preview-budget-id').textContent = `#${activeBudgetId}`;
      const now = new Date();
      document.getElementById('preview-date').textContent = now.toLocaleDateString('es-AR');

      document.getElementById('preview-client').textContent = clientName;
      document.getElementById('preview-dni').textContent = `DNI/CUIT: ${clientDni}`;
      document.getElementById('preview-loc').textContent =
        `Rad: ${[clientCity, clientProvince].filter(Boolean).join(', ')} • Secc: ${clientSeccional}`;

      document.getElementById('preview-veh').textContent =
        `${vehicleModel}${vehicleYear ? ` (${vehicleYear})` : ''}${vehicleType ? ` • ${vehicleType}` : ''}`;
      document.getElementById('preview-patente').textContent = vehicleDominio;
      document.getElementById('preview-val-str').textContent = `Valuación DNRPA: $${formatCurrency(vehicleValuation)}`;

      document.getElementById('preview-tramite-name').textContent = procedureText;
      document.getElementById('preview-origin-badge').textContent = `${vehicleOrigin.toUpperCase()} (${dnrpaRate}%)`;

      document.getElementById('prev-dnrpa-rate').textContent = dnrpaRate.toFixed(1);
      document.getElementById('prev-dnrpa-amt').textContent =
        valuationMissing && dnrpaRate > 0 ? 'Falta valuación' : `$${formatCurrency(dnrpaAmt)}`;

      document.getElementById('prev-dgr-rate').textContent = dgrRate.toFixed(1);
      document.getElementById('prev-dgr-amt').textContent =
        valuationMissing && dgrRate > 0 ? 'Falta valuación' : `$${formatCurrency(dgrAmt)}`;

      document.getElementById('prev-forms-amt').textContent = `$${formatCurrency(costFormsFixed)}`;
      document.getElementById('prev-verif-amt').textContent = `$${formatCurrency(costF12)}`;
      document.getElementById('prev-acor-amt').textContent = `$${formatCurrency(costAcor)}`;

      document.getElementById('prev-subtotal-registral').textContent = `$${formatCurrency(subtotalRegistral)}`;
      document.getElementById('prev-honorarios-amt').textContent = `$${formatCurrency(honorariosTotal)}`;
      document.getElementById('prev-total-general').textContent = `$${formatCurrency(totalGeneral)}`;
      document.getElementById('prev-anticipo-label').textContent = valuationMissing
        ? 'Falta la valuación: no incluye arancel ni sellos'
        : anticipoLabel;

      const previewDocSummary = document.getElementById('preview-doc-summary');
      previewDocSummary.innerHTML = '';
      const docs = getProcedureDocuments(procedureKey);

      let pendings = [];
      docs.forEach(doc => {
        const state = currentDocStatus[doc.id] || 'pendiente';
        if (state === 'pendiente') {
          pendings.push(doc.name);
        }
      });

      if (pendings.length > 0) {
        const pItem = document.createElement('div');
        pItem.className = 'text-amber-700 font-medium';
        pItem.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1"></i> Faltan entregar: ${pendings.slice(0, 3).join(', ')}${pendings.length > 3 ? '...' : ''}`;
        previewDocSummary.appendChild(pItem);
      } else {
        const pItem = document.createElement('div');
        pItem.className = 'text-emerald-700 font-medium';
        pItem.innerHTML = `<i class="fa-solid fa-circle-check mr-1"></i> Toda la documentación inicial se encuentra entregada.`;
        previewDocSummary.appendChild(pItem);
      }

      applyDocConfigToVoucher();

      return {
        clientName, clientDni, clientPhone, clientEmail, clientCity, clientProvince, clientSeccional,
        vehicleDominio, vehicleModel, vehicleYear, vehicleType, vehicleOrigin, vehicleValuation,
        procedureKey, procedureText,
        dnrpaRate, dgrRate, dnrpaAmt, dgrAmt, costFormsFixed, costF12, costAcor,
        subtotalRegistral, honorarioBase, complexityFactor, honorariosTotal,
        totalGeneral, anticipoAmt, anticipoLabel
      };
    }

    function openDocExportModal(defaultAction = 'pdf') {
      const modal = document.getElementById('doc-export-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');

      document.getElementById('cfg-doc-paper-size').value = docExportConfig.paperSize;
      document.getElementById('cfg-doc-orientation').value = docExportConfig.orientation;
      document.getElementById('cfg-doc-show-header').checked = docExportConfig.showHeader;
      document.getElementById('cfg-doc-show-breakdown').checked = docExportConfig.showBreakdown;
      document.getElementById('cfg-doc-show-fees').checked = docExportConfig.showFees;
      document.getElementById('cfg-doc-show-docs').checked = docExportConfig.showDocs;
      document.getElementById('cfg-doc-show-anticipo').checked = docExportConfig.showAnticipo;
      document.getElementById('cfg-doc-validity-days').value = docExportConfig.validityDays;
      document.getElementById('cfg-doc-custom-notes').value = docExportConfig.customNotes;
      document.getElementById('cfg-doc-autosave').checked = docExportConfig.autoSave;

      updateDocExportPreview();
    }

    function closeDocExportModal() {
      const modal = document.getElementById('doc-export-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function updateDocExportPreview() {
      docExportConfig.paperSize = document.getElementById('cfg-doc-paper-size').value;
      docExportConfig.orientation = document.getElementById('cfg-doc-orientation').value;
      docExportConfig.showHeader = document.getElementById('cfg-doc-show-header').checked;
      docExportConfig.showBreakdown = document.getElementById('cfg-doc-show-breakdown').checked;
      docExportConfig.showFees = document.getElementById('cfg-doc-show-fees').checked;
      docExportConfig.showDocs = document.getElementById('cfg-doc-show-docs').checked;
      docExportConfig.showAnticipo = document.getElementById('cfg-doc-show-anticipo').checked;
      docExportConfig.validityDays = document.getElementById('cfg-doc-validity-days').value;
      docExportConfig.customNotes = document.getElementById('cfg-doc-custom-notes').value.trim();
      docExportConfig.autoSave = document.getElementById('cfg-doc-autosave').checked;

      applyDocConfigToVoucher();
    }

    function applyDocConfigToVoucher() {
      const headerBox = document.getElementById('preview-header-box');
      if (headerBox) {
        headerBox.style.display = docExportConfig.showHeader ? 'flex' : 'none';
      }

      const rowsToToggle = ['row-prev-dnrpa', 'row-prev-dgr', 'row-prev-forms', 'row-prev-verif', 'row-prev-acor', 'row-prev-subtotal'];
      const unifiedRow = document.getElementById('row-prev-unified');
      const honorariosRow = document.getElementById('row-prev-honorarios');

      if (!docExportConfig.showBreakdown) {
        rowsToToggle.forEach(rId => {
          const el = document.getElementById(rId);
          if (el) el.classList.add('hidden');
        });
        if (honorariosRow) honorariosRow.classList.add('hidden');
        if (unifiedRow) {
          unifiedRow.classList.remove('hidden');
          unifiedRow.classList.add('flex');
          const totalVal = document.getElementById('prev-total-general').textContent;
          document.getElementById('prev-unified-amt').textContent = totalVal;
        }
      } else {
        rowsToToggle.forEach(rId => {
          const el = document.getElementById(rId);
          if (el) el.classList.remove('hidden');
        });
        if (unifiedRow) {
          unifiedRow.classList.add('hidden');
          unifiedRow.classList.remove('flex');
        }
        if (honorariosRow) {
          if (docExportConfig.showFees) {
            honorariosRow.classList.remove('hidden');
            honorariosRow.classList.add('flex');
          } else {
            honorariosRow.classList.add('hidden');
            honorariosRow.classList.remove('flex');
          }
        }
      }

      const anticipoLabel = document.getElementById('prev-anticipo-label');
      if (anticipoLabel) {
        anticipoLabel.style.display = docExportConfig.showAnticipo ? 'block' : 'none';
      }

      const docSummaryBox = document.getElementById('preview-doc-summary-box');
      if (docSummaryBox) {
        docSummaryBox.style.display = docExportConfig.showDocs ? 'block' : 'none';
      }

      const notesBox = document.getElementById('preview-custom-notes-box');
      const notesText = document.getElementById('preview-custom-notes-text');
      if (notesBox && notesText) {
        if (docExportConfig.customNotes.length > 0) {
          notesText.textContent = docExportConfig.customNotes;
          notesBox.classList.remove('hidden');
        } else {
          notesBox.classList.add('hidden');
        }
      }

      const disclaimer = document.getElementById('preview-legal-disclaimer');
      if (disclaimer) {
        disclaimer.textContent = `* Presupuesto válido por ${docExportConfig.validityDays} días hábiles. Los montos de aranceles y sellos provinciales (DGR) son calculados sobre las tablas vigentes de la DNRPA y pueden ajustarse si el organismo actualiza los valores antes del ingreso del trámite.`;
      }
    }

    function executeDocumentExport(targetAction) {
      if (!ensureConfigComplete()) return;
      updateDocExportPreview();

      // Always auto-save whenever user outputs or downloads
      saveCurrentBudget(true);

      closeDocExportModal();

      if (targetAction === 'print') {
        showToast("Abriendo diálogo de impresión...", "info");
        setTimeout(() => {
          window.print();
        }, 200);
      } else if (targetAction === 'pdf') {
        generatePDF();
      }
    }

    function generatePDF() {
      const element = document.getElementById('printable-budget');
      const data = recalcAndRender();
      showToast("Generando archivo PDF con tu configuración...", "info");

      const paperSize = docExportConfig.paperSize || 'a4';
      const orientation = docExportConfig.orientation || 'portrait';

      const opt = {
        margin: [8, 8, 8, 8],
        filename: `Presupuesto_${data.vehicleDominio}_${activeBudgetId}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: paperSize, orientation: orientation }
      };

      html2pdf().set(opt).from(element).save().then(() => {
        showToast("PDF descargado correctamente.", "success");
      }).catch(err => {
        console.error(err);
        showToast("Error al exportar PDF. Puede usar la opción de imprimir.", "error");
      });
    }

    let historyPage = 1;
    const HISTORY_PAGE_SIZE = 10;

    function getProcedureLabel(key) {
      return (TRAMITES_BY_KEY[key] && TRAMITES_BY_KEY[key].label) || String(key || '').replaceAll('_', ' ');
    }

    // Minúsculas, sin acentos ni espacios: «AF482LK» encuentra «AF 482 LK» y «Gómez» encuentra «gomez».
    function normalizeSearchText(value) {
      return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '')
        .toLowerCase();
    }

    function onHistoryFilterChange() {
      historyPage = 1;
      renderHistoryTable();
    }

    function renderHistoryTable() {
      const tbody = document.getElementById('history-table-body');
      const emptyState = document.getElementById('history-empty-state');
      const query = normalizeSearchText(document.getElementById('search-query')?.value);
      const filterStatus = document.getElementById('filter-status')?.value || 'all';
      const filterProc = document.getElementById('filter-procedure')?.value || 'all';
      const dateFrom = document.getElementById('filter-date-from')?.value || '';
      const dateTo = document.getElementById('filter-date-to')?.value || '';

      if (!tbody) return;
      tbody.innerHTML = '';

      const filtered = budgetDatabase.filter(item => {
        const matchesQuery = !query || [
          item.client?.name, item.client?.dni, item.vehicle?.dominio, item.vehicle?.model,
          item.client?.city, item.client?.province, item.id
        ].some(field => normalizeSearchText(field).includes(query));
        const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
        const matchesProc = filterProc === 'all' || item.procedure === filterProc;
        const matchesFrom = !dateFrom || (item.date || '') >= dateFrom;
        const matchesTo = !dateTo || (item.date || '') <= dateTo;
        return matchesQuery && matchesStatus && matchesProc && matchesFrom && matchesTo;
      });

      if (filtered.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        const emptyText = document.getElementById('history-empty-text');
        if (emptyText) {
          emptyText.textContent = budgetDatabase.length === 0
            ? 'Todavía no hay presupuestos guardados. Completá uno en el editor y se guardará solo.'
            : 'No se encontraron presupuestos que coincidan con la búsqueda.';
        }
        historyPage = 1;
        updateHistoryPagination(filtered);
        return;
      }
      if (emptyState) emptyState.classList.add('hidden');

      const totalPages = Math.max(1, Math.ceil(filtered.length / HISTORY_PAGE_SIZE));
      historyPage = Math.min(historyPage, totalPages);
      const pageItems = filtered.slice((historyPage - 1) * HISTORY_PAGE_SIZE, historyPage * HISTORY_PAGE_SIZE);

      pageItems.forEach(item => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-slate-50 transition";

        let statusColor = "bg-amber-100 text-amber-800";
        if (item.status === 'Aceptado') statusColor = "bg-blue-100 text-blue-800";
        if (item.status === 'Finalizado') statusColor = "bg-emerald-100 text-emerald-800";
        if (item.status === 'Cancelado') statusColor = "bg-rose-100 text-rose-800";

        tr.innerHTML = `
          <td class="py-3 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
              <div>${escapeHtml(item.id)}</div>
            <div class="text-[10px] font-normal text-slate-400">${escapeHtml(item.date)}</div>
          </td>
          <td class="py-3 px-4 whitespace-nowrap">
              <div class="font-semibold text-slate-800">${escapeHtml(item.client?.name)}</div>
              <div class="text-[11px] text-slate-500">${escapeHtml(item.client?.phone)} • ${escapeHtml([item.client?.city, item.client?.province].filter(Boolean).join(', '))}</div>
          </td>
          <td class="py-3 px-4 whitespace-nowrap">
              <span class="px-1.5 py-0.5 rounded font-mono font-bold bg-slate-100 border text-[11px]">${escapeHtml(item.vehicle?.dominio)}</span>
              <span class="text-slate-600 ml-1 truncate max-w-[150px] inline-block align-middle">${escapeHtml(item.vehicle?.model)}</span>
          </td>
          <td class="py-3 px-4 text-slate-600 whitespace-nowrap">
            ${escapeHtml(getProcedureLabel(item.procedure))}
          </td>
          <td class="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
            $${formatCurrency(item.costs.totalGeneral)}
          </td>
          <td class="py-3 px-4 text-center whitespace-nowrap">
            <select aria-label="Estado del presupuesto ${escapeHtml(item.id)}" onchange="updateBudgetStatus('${item.id}', this.value)" class="text-[10px] font-bold px-2 py-0.5 rounded-full border-0 cursor-pointer ${statusColor} outline-none">
              <option value="Pendiente" ${item.status === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
              <option value="Aceptado" ${item.status === 'Aceptado' ? 'selected' : ''}>Aceptado</option>
              <option value="Finalizado" ${item.status === 'Finalizado' ? 'selected' : ''}>Finalizado</option>
              <option value="Cancelado" ${item.status === 'Cancelado' ? 'selected' : ''}>Cancelado</option>
            </select>
          </td>
          <td class="py-3 px-4 text-center whitespace-nowrap">
            <div class="flex items-center justify-center gap-1.5">
              <button onclick="openQuickViewModal('${item.id}')" title="Ver Comprobante Completo" aria-label="Ver Comprobante Completo" class="p-2 rounded hover:bg-slate-200 text-slate-700">
                <i class="fa-solid fa-eye"></i>
              </button>
              <button onclick="loadBudgetIntoForm('${item.id}')" title="Cargar y Editar" aria-label="Cargar y Editar" class="p-2 rounded hover:bg-slate-200 text-brand-600">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button onclick="sendDatabaseWhatsApp('${item.id}')" title="Reenviar WhatsApp" aria-label="Reenviar WhatsApp" class="p-2 rounded hover:bg-emerald-100 text-emerald-600">
                <i class="fa-brands fa-whatsapp"></i>
              </button>
              <button onclick="deleteBudget('${item.id}')" title="Eliminar Presupuesto" aria-label="Eliminar Presupuesto" class="p-2 rounded hover:bg-rose-100 text-rose-600">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        `;
        tbody.appendChild(tr);
      });
      updateHistoryPagination(filtered);
    }

    function updateHistoryPagination(filtered) {
      const totalItems = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / HISTORY_PAGE_SIZE));
      const summary = document.getElementById('history-summary');
      const label = document.getElementById('history-page-label');
      const prev = document.getElementById('history-prev-page');
      const next = document.getElementById('history-next-page');
      if (summary) summary.textContent = totalItems === 0
        ? 'Sin resultados'
        : `${totalItems} ${totalItems === 1 ? 'presupuesto' : 'presupuestos'} · $${formatCurrency(filtered.reduce((sum, item) => sum + (Number(item.costs?.totalGeneral) || 0), 0))} en total`;
      if (label) label.textContent = `Página ${historyPage} de ${totalPages}`;
      if (prev) prev.disabled = historyPage <= 1;
      if (next) next.disabled = historyPage >= totalPages;
    }

    function changeHistoryPage(delta) {
      historyPage += delta;
      if (historyPage < 1) historyPage = 1;
      renderHistoryTable();
    }

    function csvCell(value) {
      const text = String(value ?? '');
      return `"${text.replaceAll('"', '""')}"`;
    }

    function exportDatabaseCSV() {
      const headers = ['ID', 'Fecha', 'Estado', 'Cliente', 'DNI_CUIT', 'Telefono', 'Localidad', 'Provincia', 'Tramite', 'Dominio', 'Modelo', 'Ano', 'Valuacion', 'Total'];
      const rows = budgetDatabase.map(item => [
        item.id,
        item.date,
        item.status,
        item.client?.name,
        item.client?.dni,
        item.client?.phone,
        item.client?.city,
        item.client?.province,
        item.procedure,
        item.vehicle?.dominio,
        item.vehicle?.model,
        item.vehicle?.year,
        item.vehicle?.valuation,
        item.costs?.totalGeneral
      ]);
      const csv = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `presupuestos_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Historial exportado a CSV.', 'success');
    }

    async function updateBudgetStatus(id, newStatus) {
      const b = budgetDatabase.find(x => x.id === id);
      if (b) {
        b.status = newStatus;
        b.updatedAt = new Date().toISOString();
        persistBudgets();
        showToast(`Estado de #${id} actualizado a ${newStatus}`, "info");
        renderHistoryTable();
      }
    }

    async function deleteBudget(id) {
      if (!window.confirm(`¿Eliminar el presupuesto #${id}? Esta acción no se puede deshacer.`)) {
        return;
      }
      if (id === activeBudgetId) clearTimeout(autoSaveTimer); // evita que el autoguardado lo reviva
      budgetDatabase = budgetDatabase.filter(b => b.id !== id);
      persistBudgets();
      showToast(`Presupuesto #${id} eliminado.`, "info");
      updateBadgeCount();
      renderRecentBudgetsBar();
      renderHistoryTable();
    }

    let budgetFormLoadRequest = 0;

    async function loadBudgetIntoForm(id) {
      const b = budgetDatabase.find(x => x.id === id);
      if (!b) return;
      const requestId = ++budgetFormLoadRequest;

      activeBudgetId = b.id;
      document.getElementById('client-name').value = b.client.name;
      document.getElementById('client-dni').value = b.client.dni;
      document.getElementById('client-phone').value = b.client.phone;
      document.getElementById('client-email').value = b.client.email || '';
      const provinceSelect = document.getElementById('client-province');
      provinceSelect.value = b.client.province || '';
      await loadLocalities(provinceSelect.value, b.client.city || '');
      if (requestId !== budgetFormLoadRequest) return;
      await loadSeccionalOptions(
        provinceSelect.value,
        b.client.city || '',
        b.client.seccional || ''
      );
      if (requestId !== budgetFormLoadRequest) return;

      document.getElementById('procedure-type').value = b.procedure;
      initChecklist(b.procedure);

      if (b.checklist && b.checklist.length > 0) {
        b.checklist.forEach(item => {
          if (currentDocStatus.hasOwnProperty(item.id)) {
            setDocState(item.id, item.status);
          }
        });
      }

      document.getElementById('vehicle-dominio').value = b.vehicle.dominio;
      document.getElementById('vehicle-model').value = b.vehicle.model;
      document.getElementById('vehicle-year').value = b.vehicle.year;
      document.getElementById('vehicle-type').value = b.vehicle.type || '';
      document.getElementById('vehicle-origin').value = b.vehicle.origin;
      document.getElementById('vehicle-valuation').value = b.vehicle.valuation;

      document.getElementById('tax-dnrpa-rate').value = b.costs.dnrpaRate;
      document.getElementById('tax-dgr-rate').value = b.costs.dgrRate;
      document.getElementById('cost-forms-fixed').value = b.costs.formsFixed;
      document.getElementById('cost-f12-verif').value = b.costs.f12Verif;
      document.getElementById('cost-acor-tax').value = b.costs.acorTax;

      document.getElementById('honorario-base').value = b.costs.honorarioBase;
      document.getElementById('honorario-complexity').value = b.costs.complexityFactor.toString();

      document.getElementById('budget-status-pill').textContent = b.status;

      switchView('creator');
      recalcAndRender();
      renderRecentBudgetsBar();
      showToast(`Presupuesto #${id} cargado en el editor.`, "info");
    }

    function updateBadgeCount() {
      const badge = document.getElementById('budget-count-badge');
      if (badge) badge.textContent = budgetDatabase.length;
    }

    function buildWhatsAppText(data) {
      let pendingDocs = [];
      const docs = getProcedureDocuments(data.procedureKey);
      docs.forEach(d => {
        if (currentDocStatus[d.id] === 'pendiente') pendingDocs.push(d.name);
      });

      const message = `*PRESUPUESTO GESTORÍA AUTOMOTOR CORRIENTES*\n` +
        `Hola *${data.clientName}*, adjuntamos el detalle del presupuesto para su vehículo:\n\n` +
        `📋 *Trámite:* ${data.procedureText}\n` +
        `🚗 *Automotor:* ${data.vehicleModel}${data.vehicleYear ? ` (${data.vehicleYear})` : ''}\n` +
        `🏷️ *Tipo de vehículo:* ${data.vehicleType || '-'}\n` +
        `🔢 *Dominio:* ${data.vehicleDominio}\n` +
        `📍 *Localidad:* ${data.clientCity}\n` +
        `🗺️ *Provincia:* ${data.clientProvince || '-'}\n\n` +
        `*DESGLOSE DE GASTOS:*\n` +
        `• Arancel DNRPA (${data.dnrpaRate}%): $${formatCurrency(data.dnrpaAmt)}\n` +
        `• Sellos DGR Corrientes (${data.dgrRate}%): $${formatCurrency(data.dgrAmt)}\n` +
        `• Formularios oficiales (08/02): $${formatCurrency(data.costFormsFixed)}\n` +
        `• Verificación Policial F-12: $${formatCurrency(data.costF12)}\n` +
        `• Tasas Municipales / ACOR: $${formatCurrency(data.costAcor)}\n` +
        `-----------------------------\n` +
        `🏛️ *Subtotal Gastos Registrales:* $${formatCurrency(data.subtotalRegistral)}\n` +
        `💼 *Honorarios de Gestoría:* $${formatCurrency(data.honorariosTotal)}\n` +
        `-----------------------------\n` +
        `💰 *TOTAL GENERAL:* $${formatCurrency(data.totalGeneral)}\n` +
        `💳 *${data.anticipoLabel}*\n\n` +
        (pendingDocs.length > 0 ? `⚠️ *Documentación faltante:* \n- ${pendingDocs.join('\n- ')}\n\n` : `✅ *Documentación:* Completa.\n\n`) +
        `_Mandatario: ${GESTOR_CONFIG.gestorName} (${GESTOR_CONFIG.matricula})_\n` +
        `_Válido por 10 días hábiles. Sujeto a actualización de tabla DNRPA._`;

      return message;
    }

    function sendViaWhatsApp() {
      if (!ensureConfigComplete()) return;
      // Automatically save before sending
      saveCurrentBudget(true);

      const data = recalcAndRender();
      let phone = data.clientPhone.replace(/\D/g, '');
      if (!phone || phone.length < 6) {
        showToast("Por favor ingrese un número de teléfono válido.", "error");
        return;
      }
      if (!phone.startsWith('54')) {
        phone = '549' + phone;
      }

      const text = buildWhatsAppText(data);
      const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
      showToast("Abriendo WhatsApp y guardando presupuesto...", "success");
    }

    function sendDatabaseWhatsApp(id) {
      if (!ensureConfigComplete()) return;
      const b = budgetDatabase.find(x => x.id === id);
      if (!b) return;

      const data = {
        clientName: b.client.name,
        clientPhone: b.client.phone,
        clientCity: b.client.city,
        clientProvince: b.client.province || '',
        procedureText: b.procedureName || getProcedureLabel(b.procedure),
        procedureKey: b.procedure,
        vehicleModel: b.vehicle.model,
        vehicleYear: b.vehicle.year,
        vehicleType: b.vehicle.type || '',
        vehicleDominio: b.vehicle.dominio,
        dnrpaRate: b.costs.dnrpaRate,
        dnrpaAmt: b.costs.dnrpaAmt,
        dgrRate: b.costs.dgrRate,
        dgrAmt: b.costs.dgrAmt,
        costFormsFixed: b.costs.formsFixed,
        costF12: b.costs.f12Verif,
        costAcor: b.costs.acorTax,
        subtotalRegistral: b.costs.subtotalRegistral,
        honorariosTotal: b.costs.honorariosTotal,
        totalGeneral: b.costs.totalGeneral,
        anticipoLabel: `Anticipo sugerido: $${formatCurrency(b.costs.anticipo)}`
      };

      let phone = data.clientPhone.replace(/\D/g, '');
      if (!phone.startsWith('54')) phone = '549' + phone;

      const text = buildWhatsAppText(data);
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
    }

    function sendViaEmail() {
      if (!ensureConfigComplete()) return;
      saveCurrentBudget(true);
      const data = recalcAndRender();
      const email = document.getElementById('client-email').value;
      const subject = `Presupuesto de Gestoría #${activeBudgetId} - ${data.vehicleDominio} - ${GESTOR_CONFIG.studioName}`;
      const body = buildWhatsAppText(data).replace(/\*/g, '');
      const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailtoUrl;
    }

    async function copyFormattedText() {
      if (!ensureConfigComplete()) return;
      saveCurrentBudget(true);
      const data = recalcAndRender();
      const text = buildWhatsAppText(data);
      try {
        await navigator.clipboard.writeText(text);
        showToast("Texto copiado al portapapeles y guardado.", "success");
      } catch (error) {
        showToast("No se pudo acceder al portapapeles.", "error");
      }
    }

    function switchView(viewName) {
      const creatorView = document.getElementById('view-creator');
      const historyView = document.getElementById('view-history');
      const btnCreator = document.getElementById('nav-btn-creator');
      const btnHistory = document.getElementById('nav-btn-history');

      if (viewName === 'creator') {
        creatorView.classList.remove('hidden');
        historyView.classList.add('hidden');
        btnCreator.className = "px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-brand-600 text-white hover:bg-brand-500 transition shadow-sm flex items-center gap-1.5";
        btnHistory.className = "px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition flex items-center gap-1.5";
      } else {
        creatorView.classList.add('hidden');
        historyView.classList.remove('hidden');
        btnHistory.className = "px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-brand-600 text-white hover:bg-brand-500 transition shadow-sm flex items-center gap-1.5";
        btnCreator.className = "px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition flex items-center gap-1.5";
        renderHistoryTable();
      }
    }

    function exportDatabaseJSON() {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(
        JSON.stringify({ budgets: budgetDatabase, tariffs: userTariffs }, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `presupuestos_gestoria_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast("Copia de seguridad descargada en JSON.", "success");
    }

    const BUDGET_STATUSES = ['Pendiente', 'Aceptado', 'Finalizado', 'Cancelado'];
    const BUDGET_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

    // Convierte un presupuesto leído de un archivo en uno seguro para mostrar y guardar.
    // Devuelve null si le faltan datos esenciales.
    function sanitizeImportedBudget(raw) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const id = String(raw.id ?? '');
      if (!BUDGET_ID_PATTERN.test(id)) return null;
      const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
      if (!isObject(raw.client) || !isObject(raw.vehicle) || !isObject(raw.costs)) return null;

      const text = value => (value === null || value === undefined) ? '' : String(value).slice(0, 300);
      const num = value => {
        const n = Number(value);
        return Number.isFinite(n) ? n : 0;
      };
      const objectWith = (source, textKeys, numberKeys = []) => {
        const out = {};
        textKeys.forEach(key => { out[key] = text(source[key]); });
        numberKeys.forEach(key => { out[key] = num(source[key]); });
        return out;
      };

      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date)) ? String(raw.date) : '';
      const updatedAt = Number.isNaN(Date.parse(raw.updatedAt)) ? (date ? `${date}T00:00:00.000Z` : '') : String(raw.updatedAt);

      return {
        id,
        date,
        updatedAt,
        status: BUDGET_STATUSES.includes(raw.status) ? raw.status : 'Pendiente',
        client: objectWith(raw.client, ['name', 'dni', 'phone', 'email', 'city', 'province', 'seccional']),
        vehicle: objectWith(raw.vehicle, ['dominio', 'model', 'year', 'type', 'origin'], ['valuation']),
        procedure: text(raw.procedure),
        procedureName: text(raw.procedureName),
        costs: objectWith(raw.costs, [], [
          'dnrpaRate', 'dgrRate', 'dnrpaAmt', 'dgrAmt', 'formsFixed', 'f12Verif', 'acorTax',
          'subtotalRegistral', 'honorarioBase', 'complexityFactor', 'honorariosTotal', 'totalGeneral', 'anticipo'
        ]),
        checklist: Array.isArray(raw.checklist)
          ? raw.checklist.filter(isObject).map(item => objectWith(item, ['id', 'name', 'status']))
          : []
      };
    }

    // El estimador del DNRPA no se puede abrir con la patente cargada (pide captcha),
    // así que se copia la patente sin espacios ni guiones para pegarla allá.
    function copyDominioForEstimator() {
      const dominio = document.getElementById('vehicle-dominio').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!dominio) {
        showToast('Cargá la patente para copiarla y pegarla en el estimador.', 'info');
        return;
      }
      if (!navigator.clipboard) {
        showToast(`Ingresá la patente ${dominio} en el estimador.`, 'info');
        return;
      }
      navigator.clipboard.writeText(dominio)
        .then(() => showToast(`Patente ${dominio} copiada: pegala en el estimador del DNRPA.`, 'success'))
        .catch(() => showToast(`Ingresá la patente ${dominio} en el estimador.`, 'info'));
    }

    // ---------- Versión, novedades y actualizaciones ----------
    const APP_RELEASES = Array.isArray(window.APP_RELEASES) ? window.APP_RELEASES : [];
    const APP_VERSION = APP_RELEASES.length ? Number(APP_RELEASES[0].version) : 0;
    const SEEN_VERSION_KEY = 'gestoria_version_vista';
    let pendingUpdateVersion = null;

    function renderReleaseNotes(releases) {
      const list = document.getElementById('release-notes-list');
      list.innerHTML = '';
      releases.forEach((release, index) => {
        const card = document.createElement('section');
        card.className = 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5';

        const head = document.createElement('div');
        head.className = 'flex flex-wrap items-center gap-2';
        const badge = document.createElement('span');
        badge.className = `text-xs font-bold px-2 py-0.5 rounded-full ${index === 0 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 border border-slate-200'}`;
        badge.textContent = `v${release.version}`;
        const date = document.createElement('span');
        date.className = 'text-xs text-slate-400';
        date.textContent = release.date || '';
        head.append(badge, date);

        const title = document.createElement('h3');
        title.className = 'mt-2 text-base font-bold text-slate-900';
        title.textContent = release.title || '';

        const items = document.createElement('ul');
        items.className = 'mt-2 space-y-2';
        (release.items || []).forEach(text => {
          const li = document.createElement('li');
          li.className = 'flex gap-2 text-sm text-slate-700 leading-relaxed';
          const icon = document.createElement('i');
          icon.className = 'fa-solid fa-circle-check text-emerald-500 mt-1 text-xs shrink-0';
          icon.setAttribute('aria-hidden', 'true');
          const span = document.createElement('span');
          span.textContent = text;
          li.append(icon, span);
          items.appendChild(li);
        });

        card.append(head, title, items);
        list.appendChild(card);
      });
    }

    // Sin argumento muestra todas las versiones. Con un número, solo las posteriores a esa
    // versión (lo que cambió desde la última vez que se abrió la app).
    function openReleaseNotes(sinceVersion) {
      const onlyNew = Number.isFinite(sinceVersion);
      const releases = onlyNew
        ? APP_RELEASES.filter(release => Number(release.version) > sinceVersion)
        : APP_RELEASES;
      if (releases.length === 0) return;

      document.getElementById('release-notes-kicker').textContent = onlyNew
        ? `La app se actualizó a la versión v${APP_VERSION}`
        : `Versión actual: v${APP_VERSION}`;
      document.getElementById('release-notes-title').textContent = onlyNew
        ? (releases.length === 1 ? 'Novedades de esta versión' : 'Novedades desde tu última visita')
        : 'Novedades';
      document.getElementById('release-notes-all-btn').classList.toggle('hidden', !onlyNew || releases.length === APP_RELEASES.length);
      renderReleaseNotes(releases);

      const modal = document.getElementById('release-notes-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      modal.querySelector('.overflow-y-auto').scrollTop = 0;
    }

    function closeReleaseNotes() {
      const modal = document.getElementById('release-notes-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      markVersionSeen();
    }

    function markVersionSeen() {
      try {
        localStorage.setItem(SEEN_VERSION_KEY, String(APP_VERSION));
      } catch (error) {
        console.warn('No se pudo guardar la versión vista:', error);
      }
    }

    // Al abrir una versión nueva por primera vez, muestra sus novedades en pantalla completa.
    // A quien usa la app por primera vez no se le muestran: no tiene nada que comparar.
    function showReleaseNotesIfUpdated() {
      if (!APP_VERSION) return;
      let seen = NaN;
      let hasPreviousData = false;
      try {
        seen = Number(localStorage.getItem(SEEN_VERSION_KEY));
        hasPreviousData = Object.values(STORAGE_KEYS).some(key => localStorage.getItem(key) !== null);
      } catch (error) {
        return;
      }
      if (!seen) {
        if (hasPreviousData) {
          openReleaseNotes(APP_VERSION - 1);
        } else {
          markVersionSeen();
        }
        return;
      }
      if (seen < APP_VERSION) openReleaseNotes(seen);
    }

    function askWorkerVersion(worker) {
      return new Promise(resolve => {
        if (!worker) return resolve(null);
        const channel = new MessageChannel();
        const timer = setTimeout(() => resolve(null), 3000);
        channel.port1.onmessage = event => {
          clearTimeout(timer);
          resolve(Number(event.data && event.data.version) || null);
        };
        worker.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
      });
    }

    function showUpdateBanner() {
      if (pendingUpdateVersion === null) return;
      document.getElementById('update-banner-version').textContent =
        pendingUpdateVersion ? `(v${pendingUpdateVersion})` : '';
      const banner = document.getElementById('update-banner');
      banner.classList.remove('hidden');
      banner.classList.add('flex');
    }

    function dismissUpdateBanner() {
      const banner = document.getElementById('update-banner');
      banner.classList.add('hidden');
      banner.classList.remove('flex');
    }

    function applyAppUpdate() {
      try {
        persistDraft();
      } catch (error) {
        console.warn('No se pudo guardar el borrador antes de actualizar:', error);
      }
      window.location.reload();
    }

    // El service worker nuevo se activa solo; la página abierta sigue con la versión
    // anterior hasta recargarse, así que se avisa para que el usuario actualice.
    function watchForAppUpdates(registration) {
      let hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', async () => {
        if (!hadController) {
          hadController = true;
          return;
        }
        const version = await askWorkerVersion(navigator.serviceWorker.controller);
        if (version !== null && version <= APP_VERSION) return;
        pendingUpdateVersion = version || 0;
        showUpdateBanner();
      });

      const checkForUpdate = () => registration.update().catch(() => {});
      setInterval(checkForUpdate, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (pendingUpdateVersion !== null) {
          showUpdateBanner();
        } else {
          checkForUpdate();
        }
      });
    }

    function openImportDialog() {
      const input = document.getElementById('import-json-file');
      input.value = '';
      input.click();
    }

    // Suma los montos por trámite de una copia. Los que ya existen se reemplazan solo si la
    // copia trae una versión más nueva. Devuelve cuántos trámites cambiaron.
    function importTariffs(raw) {
      loadUserTariffs();
      const changes = {};
      Object.entries(sanitizeTariffs(raw)).forEach(([key, tariff]) => {
        const current = userTariffs[key];
        if (current && (Date.parse(tariff.updatedAt) || 0) <= (Date.parse(current.updatedAt) || 0)) return;
        changes[key] = tariff;
      });
      const count = Object.keys(changes).length;
      if (count === 0) return 0;
      return withTariffRefresh(() => updateUserTariffs(changes)) ? count : 0;
    }

    // Suma al historial los presupuestos de una copia JSON (y los montos por trámite, si
    // los trae). Los presupuestos que ya existen se reemplazan solo si la copia trae una
    // versión más nueva. Las copias anteriores a la v19 son solo la lista de presupuestos.
    async function importDatabaseJSON(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;

      let parsed;
      try {
        parsed = JSON.parse(await file.text());
      } catch (error) {
        showToast('El archivo no es una copia válida (JSON dañado).', 'error');
        return;
      }

      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.budgets) ? parsed.budgets : null);
      if (!list) {
        showToast('El archivo no tiene presupuestos para importar.', 'error');
        return;
      }

      let added = 0;
      let updated = 0;
      let unchanged = 0;
      let invalid = 0;
      list.forEach(raw => {
        const budget = sanitizeImportedBudget(raw);
        if (!budget) {
          invalid++;
          return;
        }
        const index = budgetDatabase.findIndex(b => b.id === budget.id);
        if (index < 0) {
          budgetDatabase.push(budget);
          added++;
        } else if ((Date.parse(budget.updatedAt) || 0) > (Date.parse(budgetDatabase[index].updatedAt) || 0)) {
          budgetDatabase[index] = budget;
          updated++;
        } else {
          unchanged++;
        }
      });

      const importedTariffs = importTariffs(parsed.tariffs);
      const tariffsText = `montos de ${importedTariffs} trámite${importedTariffs === 1 ? '' : 's'}`;

      if (added === 0 && updated === 0) {
        if (importedTariffs > 0) {
          showToast(`Copia importada: ${tariffsText}. No había presupuestos nuevos.`, 'success');
          return;
        }
        showToast(invalid > 0 && unchanged === 0
          ? 'Ningún presupuesto del archivo se pudo leer.'
          : 'No había presupuestos nuevos: ya estaban todos cargados.', invalid > 0 && unchanged === 0 ? 'error' : 'info');
        return;
      }

      budgetDatabase.sort((a, b) =>
        (Date.parse(b.updatedAt) || Date.parse(b.date) || 0) - (Date.parse(a.updatedAt) || Date.parse(a.date) || 0));
      persistBudgets();
      renderRecentBudgetsBar();
      renderHistoryTable();
      updateBadgeCount();

      const parts = [`${added} nuevo${added === 1 ? '' : 's'}`];
      if (updated) parts.push(`${updated} actualizado${updated === 1 ? '' : 's'}`);
      if (unchanged) parts.push(`${unchanged} ya estaba${unchanged === 1 ? '' : 'n'}`);
      if (invalid) parts.push(`${invalid} no se pudo leer`);
      if (importedTariffs) parts.push(tariffsText);
      showToast(`Copia importada: ${parts.join(', ')}.`, 'success');
    }

    function openConfigModal(isFirstRun = false) {
      document.getElementById('config-welcome').classList.toggle('hidden', isFirstRun !== true);
      document.getElementById('cfg-gestor-name').removeAttribute('aria-invalid');
      document.getElementById('cfg-gestor-phone').removeAttribute('aria-invalid');
      document.getElementById('cfg-studio-name').value = GESTOR_CONFIG.studioName;
      document.getElementById('cfg-gestor-name').value = GESTOR_CONFIG.gestorName;
      document.getElementById('cfg-gestor-matr').value = GESTOR_CONFIG.matricula;
      document.getElementById('cfg-gestor-phone').value = GESTOR_CONFIG.phone;
      document.getElementById('cfg-gestor-email').value = GESTOR_CONFIG.email;
      document.getElementById('cfg-gestor-address').value = GESTOR_CONFIG.address;
      document.getElementById('config-modal').classList.remove('hidden');
      document.getElementById('config-modal').classList.add('flex');
    }

    function closeConfigModal() {
      document.getElementById('config-modal').classList.add('hidden');
      document.getElementById('config-modal').classList.remove('flex');
    }

    function saveConfigSettings() {
      const gestorNameInput = document.getElementById('cfg-gestor-name');
      const phoneInput = document.getElementById('cfg-gestor-phone');
      const missing = [];
      [gestorNameInput, phoneInput].forEach(input => {
        const empty = !input.value.trim();
        if (empty) {
          input.setAttribute('aria-invalid', 'true');
          missing.push(input === gestorNameInput ? 'tu nombre' : 'tu teléfono');
        } else {
          input.removeAttribute('aria-invalid');
        }
      });
      if (missing.length > 0) {
        showToast(`Completá ${missing.join(' y ')}.`, 'error');
        (gestorNameInput.value.trim() ? phoneInput : gestorNameInput).focus();
        return;
      }

      GESTOR_CONFIG.studioName = document.getElementById('cfg-studio-name').value;
      GESTOR_CONFIG.gestorName = document.getElementById('cfg-gestor-name').value;
      GESTOR_CONFIG.matricula = document.getElementById('cfg-gestor-matr').value;
      GESTOR_CONFIG.phone = document.getElementById('cfg-gestor-phone').value;
      GESTOR_CONFIG.email = document.getElementById('cfg-gestor-email').value;
      GESTOR_CONFIG.address = document.getElementById('cfg-gestor-address').value;
      persistConfig();

      closeConfigModal();
      recalcAndRender();
      showToast("Configuración del mandatario actualizada.", "success");
    }

    function formatCurrency(number) {
      if (isNaN(number)) return "0";
      return new Intl.NumberFormat('es-AR').format(number);
    }

    function showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');

      let bg = 'bg-slate-900 text-white';
      let icon = 'fa-circle-info text-blue-400';
      if (type === 'success') {
        bg = 'bg-emerald-900 text-white border border-emerald-700';
        icon = 'fa-circle-check text-emerald-400';
      } else if (type === 'error') {
        bg = 'bg-rose-900 text-white border border-rose-700';
        icon = 'fa-circle-exclamation text-rose-400';
      }

      toast.className = `${bg} pointer-events-auto px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-xs font-medium transition-all duration-300 transform translate-y-2 opacity-0`;
      const iconEl = document.createElement('i');
      iconEl.className = `fa-solid ${icon} text-base`;
      iconEl.setAttribute('aria-hidden', 'true');
      const textEl = document.createElement('span');
      textEl.textContent = message;
      toast.append(iconEl, textEl);

      container.appendChild(toast);

      setTimeout(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
      }, 10);

      setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
      }, 3500);
    }

    window.switchView = switchView;
    window.initChecklist = initChecklist;
    window.setDocState = setDocState;
    window.onProcedureChange = onProcedureChange;
    window.onOriginChange = onOriginChange;
    window.onProvinceChange = onProvinceChange;
    window.onLocalityChange = onLocalityChange;
    window.resetTariffsToDefault = resetTariffsToDefault;
    window.saveCurrentTariff = saveCurrentTariff;
    window.openTariffsModal = openTariffsModal;
    window.closeTariffsModal = closeTariffsModal;
    window.saveTariffsModal = saveTariffsModal;
    window.filterTariffRows = filterTariffRows;
    window.recalcAndRender = recalcAndRender;
    window.triggerFormUpdate = triggerFormUpdate;
    window.openDocExportModal = openDocExportModal;
    window.closeDocExportModal = closeDocExportModal;
    window.updateDocExportPreview = updateDocExportPreview;
    window.executeDocumentExport = executeDocumentExport;
    window.saveCurrentBudget = saveCurrentBudget;
    window.manualSaveCurrentBudget = manualSaveCurrentBudget;
    window.createNewBudgetDraft = createNewBudgetDraft;
    window.renderHistoryTable = renderHistoryTable;
    window.onHistoryFilterChange = onHistoryFilterChange;
    window.renderRecentBudgetsBar = renderRecentBudgetsBar;
    window.openQuickViewModal = openQuickViewModal;
    window.closeQuickViewModal = closeQuickViewModal;
    window.updateBudgetStatus = updateBudgetStatus;
    window.deleteBudget = deleteBudget;
    window.loadBudgetIntoForm = loadBudgetIntoForm;
    window.sendViaWhatsApp = sendViaWhatsApp;
    window.sendDatabaseWhatsApp = sendDatabaseWhatsApp;
    window.sendViaEmail = sendViaEmail;
    window.copyFormattedText = copyFormattedText;
    window.openConfigModal = openConfigModal;
    window.closeConfigModal = closeConfigModal;
    window.saveConfigSettings = saveConfigSettings;
    window.exportDatabaseJSON = exportDatabaseJSON;
    window.openImportDialog = openImportDialog;
    window.copyDominioForEstimator = copyDominioForEstimator;
    window.openReleaseNotes = () => openReleaseNotes();
    window.closeReleaseNotes = closeReleaseNotes;
    window.applyAppUpdate = applyAppUpdate;
    window.dismissUpdateBanner = dismissUpdateBanner;
    window.importDatabaseJSON = importDatabaseJSON;
    window.exportDatabaseCSV = exportDatabaseCSV;
    window.changeHistoryPage = changeHistoryPage;

    // PWA Trigger Support
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const pwaBox = document.getElementById('pwa-native-install-box');
      if (pwaBox) pwaBox.classList.remove('hidden');
    });

    window.triggerPwaPrompt = function() {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
          if (choiceResult.outcome === 'accepted') {
            showToast("Instalando aplicación en tu dispositivo...", "success");
          }
          deferredPrompt = null;
          closeInstallModal();
        });
      }
    };

    window.openInstallModal = function() {
      const modal = document.getElementById('install-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    };

    window.closeInstallModal = function() {
      const modal = document.getElementById('install-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    };

    function uppercaseTextField(event) {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
      if (event.isComposing) return;
      if (field instanceof HTMLInputElement &&
          !['text', 'email', 'tel', 'search'].includes(field.type)) return;

      const value = field.value;
      const start = field.selectionStart;
      const end = field.selectionEnd;
      const uppercaseValue = value.toUpperCase();
      if (value === uppercaseValue) return;

      field.value = uppercaseValue;
      if (start !== null && end !== null && field.type !== 'email') {
        field.setSelectionRange(
          value.slice(0, start).toUpperCase().length,
          value.slice(0, end).toUpperCase().length
        );
      }
    }

    document.addEventListener('input', uppercaseTextField, true);
    document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], input[type="search"], textarea')
      .forEach(field => {
        field.value = field.value.toUpperCase();
      });

    // Initialize application on window load
    window.onload = function() {
      populateProcedureSelects();
      loadStoredAppData();
      populateVehicleYearOptions();
      initChecklist("transferencia");
      applyProcedureCosts("transferencia"); // si hay un borrador, sus montos los reemplazan
      loadLocalities(
        document.getElementById('client-province').value,
        document.getElementById('client-city').value
      ).then(() => loadSeccionalOptions(
        document.getElementById('client-province').value,
        document.getElementById('client-city').value,
        document.getElementById('client-seccional').value
      ));
      recalcAndRender();
      initLocalData();
      renderRecentBudgetsBar();
      renderHistoryTable();
      updateBadgeCount();
      document.getElementById('app-version-label').textContent = APP_VERSION ? `v${APP_VERSION}` : 'v–';
      if (!isConfigComplete()) openConfigModal(true);
      showReleaseNotesIfUpdated();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).then(watchForAppUpdates).catch(error => {
          console.warn('No se pudo instalar el Service Worker:', error);
        });
      }
    };


    // Con las novedades abiertas, Escape las cierra a ellas primero (están por encima).
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const notes = document.getElementById('release-notes-modal');
      if (!notes || notes.classList.contains('hidden')) return;
      event.stopImmediatePropagation();
      closeReleaseNotes();
    }, true);

    // Cerrar el modal abierto con Escape.
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const open = ['quick-view-modal', 'doc-export-modal', 'config-modal', 'install-modal', 'tariffs-modal']
        .map(id => document.getElementById(id))
        .find(el => el && !el.classList.contains('hidden'));
      if (!open) return;
      if (open.id === 'tariffs-modal') {
        closeTariffsModal(); // pregunta antes de descartar cambios
        return;
      }
      open.classList.add('hidden');
      open.classList.remove('flex');
    });

/**
 * scripts.js - Interactividad, Base de Datos Relacional y Explorador de Linajes Premium
 * Cabaña Santa Rosa - Portachuelo, Santa Cruz
 */

// 1. BASE DE DATOS EN MEMORIA (ANIMAL_REGISTRY)
const ANIMAL_REGISTRY = {

};

// 2. ESTADO GLOBAL DE LA APLICACIÓN
let activeAnimalId = "zeus";
let navigationHistory = ["zeus"];

// 3. LISTENERS DE INICIALIZACIÓN
document.addEventListener('DOMContentLoaded', () => {
    // Inicializar cargando el animal por defecto (zeus)
    loadAnimalData("zeus", false);
    
    // Configurar controladores de placeholder y teclado en editables
    setupEditableFields();
    
    // Configurar sincronización de edición en tiempo real
    setupNameSynchronization();
    
    // Configurar detector de cambios en caliente para auto-guardado
    setupHotSaveListener();
    
    // Configurar el click delegativo para tarjetas vacías del árbol (NUEVO)
    setupTreeClickDelegation();
    // Colapsar la vista del árbol a solo el ejemplar inicialmente
    collapseTreeToSpecimen();
    // Cargar datos persistidos si existen
    loadRegistryFromStorage();
});

/**
 * Carga los datos completos de un animal desde ANIMAL_REGISTRY en la interfaz física.
 * Aplica una elegante transición de opacidad (fade).
 * @param {string} animalId - ID de la clave en ANIMAL_REGISTRY
 * @param {boolean} pushToHistory - Define si se debe agregar al stack de navegación (breadcrumbs)
 */
function loadAnimalData(animalId, pushToHistory = true) {
    const data = ANIMAL_REGISTRY[animalId.toLowerCase()];
    if (!data) return;
    
    activeAnimalId = animalId.toLowerCase();
    
    if (pushToHistory) {
        // Evitar duplicados consecutivos en el historial
        if (navigationHistory[navigationHistory.length - 1] !== activeAnimalId) {
            navigationHistory.push(activeAnimalId);
        }
    }
    
    // 1. Aplicar clase de transición (desvanecimiento) a las hojas Carta
    const pages = document.querySelectorAll('.page');
    pages.forEach(p => p.classList.add('page-transitioning'));
    
    // 2. Inyectar datos tras una pequeña pausa para permitir la animación
    setTimeout(() => {
        // Cargar campos estándar (Cabaña, Info General, Pedigrí, Notas)
        for (const [key, value] of Object.entries(data)) {
            if (key === "health-history") continue; // Se maneja por separado
            
            const el = document.getElementById(key);
            if (el) {
                el.textContent = value;
                
                // Aplicar estilo de placeholder si corresponde
                const isPlaceholderVal = value.trim() === "" || value.startsWith("[") || value.endsWith("]");
                if (isPlaceholderVal) {
                    el.classList.add('placeholder-text');
                } else {
                    el.classList.remove('placeholder-text');
                }
            }
        }
        
        // Cargar Historial Clínico en Hoja 2
        loadHealthHistory(data["health-history"]);
        
        // Actualizar barra de Migas de Pan (Breadcrumbs)
        updateBreadcrumbs();
        
        // Escanear el árbol para agregar los botones interactivos (🌿) de linaje
        scanTreeForRegistry();
        
        // Actualizar la interactividad y visibilidad dinámica del árbol
        updatePedigreeTreeInteractivity();
        
        // Quitar la transición para desvelar los nuevos datos con suavidad
        pages.forEach(p => p.classList.remove('page-transitioning'));
    }, 200);
}

/**
 * Limpia y repobla la tabla de historial clínico a partir del arreglo de datos.
 * @param {Array} historyArray - Lista de objetos de registros médicos.
 */
function loadHealthHistory(historyArray) {
    const tableBody = document.querySelector('#health-table tbody');
    if (!tableBody) return;
    
    tableBody.innerHTML = ''; // Limpiar filas anteriores
    
    if (!historyArray || historyArray.length === 0) {
        // Si no tiene registros, inyectar una fila vacía estándar editable
        const blankRow = document.createElement('tr');
        blankRow.innerHTML = `
            <td><span class="placeholder-text" contenteditable="true" data-placeholder="[DD/MM/AA]">[DD/MM/AA]</span></td>
            <td><span class="placeholder-text" contenteditable="true" data-placeholder="[Evento / Control / Vacuna]">[Evento / Control / Vacuna]</span></td>
            <td><span class="placeholder-text" contenteditable="true" data-placeholder="[Dr. Nombre]">[Dr. Nombre]</span></td>
            <td>
                <div class="action-cell-container">
                    <span class="placeholder-text" contenteditable="true" data-placeholder="[Observaciones]">[Observaciones]</span>
                    <button class="btn-row-delete no-print" onclick="deleteMedicalRow(this)" title="Eliminar registro">❌</button>
                </div>
            </td>
        `;
        tableBody.appendChild(blankRow);
        setupEditableFields(blankRow);
    } else {
        historyArray.forEach(row => {
            const tr = document.createElement('tr');
            
            const isDatePlaceholder = row.date.startsWith("[");
            const isEventPlaceholder = row.event.startsWith("[");
            const isDocPlaceholder = row.doctor.startsWith("[");
            const isObsPlaceholder = row.obs.startsWith("[");
            
            tr.innerHTML = `
                <td><span class="${isDatePlaceholder ? 'placeholder-text' : ''}" contenteditable="true" data-placeholder="[DD/MM/AA]">${row.date}</span></td>
                <td><span class="${isEventPlaceholder ? 'placeholder-text' : ''}" contenteditable="true" data-placeholder="[Evento / Control / Vacuna]">${row.event}</span></td>
                <td><span class="${isDocPlaceholder ? 'placeholder-text' : ''}" contenteditable="true" data-placeholder="[Dr. Nombre]">${row.doctor}</span></td>
                <td>
                    <div class="action-cell-container">
                        <span class="${isObsPlaceholder ? 'placeholder-text' : ''}" contenteditable="true" data-placeholder="[Observaciones]">${row.obs}</span>
                        <button class="btn-row-delete no-print" onclick="deleteMedicalRow(this)" title="Eliminar registro">❌</button>
                    </div>
                </td>
            `;
            tableBody.appendChild(tr);
            setupEditableFields(tr);
        });
    }
}

/**
 * Escanea los nombres de todas las tarjetas del árbol genealógico.
 * Si el nombre coincide con un animal en la base de datos, añade un badge interactivo (🌿).
 */
function scanTreeForRegistry() {
    const cards = document.querySelectorAll('.pedigree-card');
    
    cards.forEach(card => {
        // Buscar el elemento span de nombre
        const nameEl = card.querySelector('.pedigree-name');
        if (!nameEl) return;
        
        const name = nameEl.textContent.trim().toLowerCase();
        
        // Quitar badge anterior si existe
        const existingBadge = card.querySelector('.registry-badge');
        if (existingBadge) existingBadge.remove();
        card.classList.remove('has-registry');
        
        // Si coincide con un registro (y no es el animal central activo)
        if (ANIMAL_REGISTRY[name] && name !== activeAnimalId) {
            card.classList.add('has-registry');
            
            // Crear el badge interactivo 🌿
            const badge = document.createElement('span');
            badge.className = 'registry-badge';
            badge.innerHTML = '🌿';
            badge.title = `Ver árbol genealógico completo de ${nameEl.textContent.trim()}`;
            
            // Listener de navegación al hacer clic
            badge.addEventListener('click', (e) => {
                e.stopPropagation(); // Evitar colisión de eventos con la tarjeta
                loadAnimalData(name, true);
            });
            
            card.appendChild(badge);
        }
    });
}

/**
 * Renderiza de forma dinámica las migas de pan (breadcrumbs) superiores
 * basándose en la pila de historial de navegación.
 */
function updateBreadcrumbs() {
    const container = document.getElementById('tree-breadcrumbs');
    if (!container) return;
    
    container.innerHTML = '';
    
    navigationHistory.forEach((animalId, index) => {
        // Encontrar nombre oficial
        const officialName = ANIMAL_REGISTRY[animalId] ? ANIMAL_REGISTRY[animalId]["general-name"] : animalId;
        
        const span = document.createElement('span');
        span.className = 'breadcrumb-item';
        span.textContent = officialName;
        span.dataset.animal = animalId;
        
        const isActive = index === navigationHistory.length - 1;
        if (isActive) {
            span.classList.add('active');
        } else {
            // Listener para retroceder en el historial
            span.addEventListener('click', () => {
                // Truncar el historial hasta este punto
                navigationHistory = navigationHistory.slice(0, index + 1);
                loadAnimalData(animalId, false);
            });
        }
        
        container.appendChild(span);
        
        // Agregar separador si no es el último
        if (!isActive) {
            const sep = document.createElement('span');
            span.classList.remove('active');
            sep.className = 'breadcrumb-separator';
            sep.textContent = ' ➔ ';
            container.appendChild(sep);
        }
    });
}

/**
 * Configura los eventos para todos los campos contenteditable de la ficha.
 * Permite editar textos interactivos y maneja los placeholders dinámicamente.
 */
function setupEditableFields(container = document) {
    let elementsToSetup = [];
    if (container.querySelectorAll) {
        elementsToSetup = Array.from(container.querySelectorAll('[contenteditable="true"]'));
    }
    if (container.hasAttribute && container.hasAttribute('contenteditable')) {
        elementsToSetup.push(container);
    }

    elementsToSetup.forEach(el => {
        // Eliminar listeners previos si existían en los handlers tradicionales
        el.onfocus = null;
        el.onblur = null;
        el.onkeydown = null;
        
        // Al hacer clic o foco en el elemento
        el.addEventListener('focus', () => {
            if (el.classList.contains('placeholder-text')) {
                // Respaldar el texto original (placeholder)
                if (!el.dataset.placeholder) {
                    el.dataset.placeholder = el.textContent;
                }
                
                // Limpiar el contenido para escribir limpio
                el.textContent = '';
                el.classList.remove('placeholder-text');
            }
        });

        // Al perder el foco (deseleccionar)
        el.addEventListener('blur', () => {
            const currentText = el.textContent.trim();
            
            // Si quedó vacío, restaurar el placeholder y su estilo gris
            if (currentText === '') {
                el.textContent = el.dataset.placeholder || '[Completar]';
                el.classList.add('placeholder-text');
            }
            
            // Asegurar que el cambio (incluido el placeholder restaurado) se guarde en memoria
            const id = el.id;
            if (id && ANIMAL_REGISTRY[activeAnimalId]) {
                ANIMAL_REGISTRY[activeAnimalId][id] = el.textContent;
            }
            
            // Guardar cambios específicos de la tabla médica
            if (el.closest('#health-table')) {
                saveMedicalHistory();
            }
            
            // Si se edita un nombre del pedigrí, re-evaluar la interactividad del árbol
            if (el.classList.contains('pedigree-name') || el.id === 'general-name') {
                scanTreeForRegistry();
                updatePedigreeTreeInteractivity();
                persistRegistryToStorage();
            }
        });

        // Evitar saltos de línea (Enter) en celdas de una sola línea
        el.addEventListener('keydown', (e) => {
            const isMultiLine = el.closest('td[colspan]') || 
                               el.closest('.table-notes') || 
                               el.classList.contains('pedigree-meta');
                               
            if (e.key === 'Enter' && !isMultiLine) {
                e.preventDefault();
                el.blur(); // Cierra foco y auto-guarda
            }
        });
    });
}

/**
 * Configura un listener global para atrapar cualquier edición contenteditable
 * y guardarla en tiempo real en la ficha del animal activo en memoria.
 */
function setupHotSaveListener() {
    document.addEventListener('input', (e) => {
        const target = e.target;
        if (!target.hasAttribute('contenteditable')) return;
        
        const id = target.id;
        if (id && ANIMAL_REGISTRY[activeAnimalId]) {
            // Guardar el valor editado en memoria
            const value = target.textContent;
            ANIMAL_REGISTRY[activeAnimalId][id] = value;
            
            // Si se edita el nombre en las tarjetas, escanear registros en vivo
            if (target.classList.contains('pedigree-name')) {
                scanTreeForRegistry();
                persistRegistryToStorage();
            }
        }
    });
}

/**
 * Lee todas las filas de la tabla de historial médico en el DOM
 * y las serializa dentro de la base de datos en memoria para el animal activo.
 */
function saveMedicalHistory() {
    if (!ANIMAL_REGISTRY[activeAnimalId]) return;
    
    const rows = document.querySelectorAll('#health-table tbody tr');
    const historyData = [];
    
    rows.forEach(row => {
        const spans = row.querySelectorAll('[contenteditable="true"]');
        if (spans.length >= 4) {
            const date = spans[0].textContent.trim();
            const event = spans[1].textContent.trim();
            const doctor = spans[2].textContent.trim();
            const obs = spans[3].textContent.trim();
            
            // Solo guardar si no están todos vacíos o son marcadores predeterminados
            const isEmpty = (date === '' || date.startsWith("[")) && 
                            (event === '' || event.startsWith("[")) && 
                            (doctor === '' || doctor.startsWith("[")) && 
                            (obs === '' || obs.startsWith("["));
                            
            if (!isEmpty) {
                historyData.push({ date, event, doctor, obs });
            }
        }
    });
    
    ANIMAL_REGISTRY[activeAnimalId]["health-history"] = historyData;
}

/**
 * Realiza la sincronización bidireccional del nombre del ejemplar principal
 * entre la tabla general y las tarjetas del árbol genealógico.
 */
function setupNameSynchronization() {
    const generalName = document.getElementById('general-name');
    const mainName1 = document.getElementById('main-name-1');
    const mainName2 = document.getElementById('main-name-2');

    if (!generalName || !mainName1) return;

    const syncNames = (sourceEl, targetEls) => {
        const text = sourceEl.textContent;
        const isPlaceholder = sourceEl.classList.contains('placeholder-text');
        
        targetEls.forEach(target => {
            if (!target) return;
            target.textContent = text;
            if (isPlaceholder) {
                target.classList.add('placeholder-text');
                target.dataset.placeholder = sourceEl.dataset.placeholder;
            } else {
                target.classList.remove('placeholder-text');
            }
            
            // Actualizar en el registro
            if (target.id && ANIMAL_REGISTRY[activeAnimalId]) {
                ANIMAL_REGISTRY[activeAnimalId][target.id] = text;
            }
        });
        
        // Guardar el nombre general
        if (sourceEl.id && ANIMAL_REGISTRY[activeAnimalId]) {
            ANIMAL_REGISTRY[activeAnimalId][sourceEl.id] = text;
        }
        
        // Re-escanear registros por si cambió a un linaje existente
        scanTreeForRegistry();
    };

    const otherTargets = mainName2 ? [mainName1, mainName2] : [mainName1];

    generalName.addEventListener('input', () => {
        syncNames(generalName, otherTargets);
    });

    mainName1.addEventListener('input', () => {
        syncNames(mainName1, [generalName].concat(mainName2 ? [mainName2] : []));
    });

    if (mainName2) {
        mainName2.addEventListener('input', () => {
            syncNames(mainName2, [generalName, mainName1]);
        });
    }
}

/**
 * Añade una nueva fila al historial médico clínico de forma interactiva.
 */
function addMedicalRow() {
    const tableBody = document.querySelector('#health-table tbody');
    if (!tableBody) return;

    const newRow = document.createElement('tr');
    newRow.style.opacity = '0';
    newRow.style.transition = 'opacity 0.3s ease';

    newRow.innerHTML = `
        <td><span class="placeholder-text" contenteditable="true" data-placeholder="[DD/MM/AA]">[DD/MM/AA]</span></td>
        <td><span class="placeholder-text" contenteditable="true" data-placeholder="[Evento / Control / Vacuna]">[Evento / Control / Vacuna]</span></td>
        <td><span class="placeholder-text" contenteditable="true" data-placeholder="[Dr. Nombre]">[Dr. Nombre]</span></td>
        <td>
            <div class="action-cell-container">
                <span class="placeholder-text" contenteditable="true" data-placeholder="[Observaciones]">[Observaciones]</span>
                <button class="btn-row-delete no-print" onclick="deleteMedicalRow(this)" title="Eliminar registro">❌</button>
            </div>
        </td>
    `;

    tableBody.appendChild(newRow);
    
    // Configurar los eventos de edición para las nuevas celdas
    const newEditables = newRow.querySelectorAll('[contenteditable="true"]');
    newEditables.forEach(el => {
        el.classList.add('placeholder-text');
    });
    
    // Volver a configurar eventos
    setupEditableFields(newRow);
    
    // Guardar estructura en caliente
    saveMedicalHistory();

    // Pequeño delay para la animación de entrada suave (fade-in)
    setTimeout(() => {
        newRow.style.opacity = '1';
    }, 50);
}

/**
 * Elimina una fila del historial médico clínico con una animación de salida suave.
 * @param {HTMLButtonElement} button - El botón que gatilló la eliminación.
 */
function deleteMedicalRow(button) {
    const row = button.closest('tr');
    if (!row) return;

    row.style.opacity = '0';
    setTimeout(() => {
        row.remove();
        // Guardar estructura médica tras eliminación
        saveMedicalHistory();
    }, 300);
}

/* ==========================================================================
   4. SISTEMA DINÁMICO DE INTERACTIVIDAD DEL ÁRBOL GENEALÓGICO (NUEVO)
   ========================================================================== */

// Jerarquía de dependencia de los ancestros en el pedigrí de 4 generaciones
const ANCESTOR_HIERARCHY = {
    "father": { parentKey: null, nameId: "father-name", regId: "father-reg", label: "Añadir Padre", roleName: "Padre" },
    "mother": { parentKey: null, nameId: "mother-name", regId: "mother-reg", label: "Añadir Madre", roleName: "Madre" },
    "gpf": { parentKey: "father", nameId: "gpf-name", regId: "gpf-reg", label: "Añadir Abuelo Paterno", roleName: "Abuelo Paterno" },
    "gpm": { parentKey: "father", nameId: "gpm-name", regId: "gpm-reg", label: "Añadir Abuela Paterna", roleName: "Abuela Paterna" },
    "gmf": { parentKey: "mother", nameId: "gmf-name", regId: "gmf-reg", label: "Añadir Abuelo Materno", roleName: "Abuelo Materno" },
    "gmm": { parentKey: "mother", nameId: "gmm-name", regId: "gmm-reg", label: "Añadir Abuela Materna", roleName: "Abuela Materna" },
    "gg1": { parentKey: "gpf", nameId: "gg1-name", regId: "gg1-meta", label: "Añadir Bisabuelo", roleName: "Bisabuelo" },
    "gg2": { parentKey: "gpf", nameId: "gg2-name", regId: "gg2-meta", label: "Añadir Bisabuela", roleName: "Bisabuela" },
    "gg3": { parentKey: "gpm", nameId: "gg3-name", regId: "gg3-meta", label: "Añadir Bisabuelo", roleName: "Bisabuelo" },
    "gg4": { parentKey: "gpm", nameId: "gg4-name", regId: "gg4-meta", label: "Añadir Bisabuela", roleName: "Bisabuela" },
    "gg5": { parentKey: "gmf", nameId: "gg5-name", regId: "gg5-meta", label: "Añadir Bisabuelo", roleName: "Bisabuelo" },
    "gg6": { parentKey: "gmf", nameId: "gg6-name", regId: "gg6-meta", label: "Añadir Bisabuela", roleName: "Bisabuela" },
    "gg7": { parentKey: "gmm", nameId: "gg7-name", regId: "gg7-meta", label: "Añadir Bisabuelo", roleName: "Bisabuelo" },
    "gg8": { parentKey: "gmm", nameId: "gg8-name", regId: "gg8-meta", label: "Añadir Bisabuela", roleName: "Bisabuela" }
};

/**
 * Helper para verificar si un campo tiene un marcador o está vacío.
 */
function isFieldEmpty(val) {
    if (!val) return true;
    const s = val.trim();
    return s === "" || s === "[Nombre]" || s === "[Nombre del Padre]" || s === "[Nombre de la Madre]" || s === "[Meta]" || (s.startsWith("[") && s.endsWith("]"));
}

/**
 * Actualiza la visibilidad de todas las tarjetas y ramificaciones del árbol
 * según los ancestros definidos en el animal activo.
 */
function updatePedigreeTreeInteractivity() {
    const data = ANIMAL_REGISTRY[activeAnimalId];
    if (!data) return;
    
    // 1. Determinar estados activos de cada ancestro
    const states = {};
    for (const [key, config] of Object.entries(ANCESTOR_HIERARCHY)) {
        const nameVal = data[config.nameId];
        states[key] = !isFieldEmpty(nameVal);
    }
    
    // Helper para comprobar si un nodo tiene ancestros activos (padres de él en el árbol)
    const hasActiveParents = (key) => {
        if (key === "main") {
            return states["father"] === true || states["mother"] === true;
        }
        if (key === "father") {
            return states["gpf"] === true || states["gpm"] === true;
        }
        if (key === "mother") {
            return states["gmf"] === true || states["gmm"] === true;
        }
        if (key === "gpf") {
            return states["gg1"] === true || states["gg2"] === true;
        }
        if (key === "gpm") {
            return states["gg3"] === true || states["gg4"] === true;
        }
        if (key === "gmf") {
            return states["gg5"] === true || states["gg6"] === true;
        }
        if (key === "gmm") {
            return states["gg7"] === true || states["gg8"] === true;
        }
        return false;
    };

    // Aplicar estado de conector de salida al ejemplar principal
    const mainCard = document.querySelector('.pedigree-card.main');
    if (mainCard) {
        if (!hasActiveParents("main")) {
            mainCard.classList.add('has-no-active-parents');
        } else {
            mainCard.classList.remove('has-no-active-parents');
        }
        // Asegurar botones rápidos para añadir padre/madre desde el ejemplar
        ensureMainAddButtons();
    }
    
    // 2. Iterar sobre las tarjetas y aplicar visibilidad e interactividad
    for (const [key, config] of Object.entries(ANCESTOR_HIERARCHY)) {
        const nameEl = document.getElementById(config.nameId);
        const slotEl = document.getElementById('slot-' + key);

        // Si no existe aún una tarjeta en el DOM, trabajar con el slot (creación dinámica)
        if (!nameEl) {
            const card = slotEl; // usar slot como contenedor
            if (!card) continue;

            // Determinar si debe estar visible (su padre directo debe estar activo)
            // (isVisible ya calculado arriba)
            if (!isVisible) {
                card.classList.add('is-hidden');
                card.classList.remove('is-empty');
                card.classList.remove('has-no-active-parents');
                continue;
            }

            // Si está visible y vacío, mostrar el disparador para añadir
            card.classList.remove('is-hidden');
            card.classList.add('is-empty');

            let trigger = card.querySelector('.add-ancestor-trigger');
            if (!trigger) {
                trigger = document.createElement('div');
                trigger.className = 'add-ancestor-trigger';
                trigger.innerHTML = `
                    <span class="plus-icon">➕</span>
                    <span class="add-text"></span>`;
                trigger.addEventListener('click', (e) => {
                    e.stopPropagation();
                    addAncestorAndShow(key);
                });
                card.appendChild(trigger);
            }

            const textEl = trigger.querySelector('.add-text');
            if (textEl) {
                const BTN_LABELS = {
                    "father": "Padre",
                    "mother": "Madre",
                    "gpf": "Abuelo P.",
                    "gpm": "Abuela P.",
                    "gmf": "Abuelo M.",
                    "gmm": "Abuela M.",
                    "gg1": "Bisabuelo",
                    "gg2": "Bisabuela",
                    "gg3": "Bisabuelo",
                    "gg4": "Bisabuela",
                    "gg5": "Bisabuelo",
                    "gg6": "Bisabuela",
                    "gg7": "Bisabuelo",
                    "gg8": "Bisabuela"
                };
                textEl.textContent = BTN_LABELS[key] || config.roleName;
            }

            continue;
        }

        const card = nameEl.closest('.pedigree-card');
        if (!card) continue;
        
        // Determinar si debe estar visible (su padre directo debe estar activo)
        let isVisible = true;
        if (config.parentKey !== null) {
            isVisible = states[config.parentKey] === true;
        }
        
        if (!isVisible) {
            card.classList.add('is-hidden');
            card.classList.remove('is-empty');
            card.classList.remove('has-no-active-parents');
        } else {
            card.classList.remove('is-hidden');
            
            // Si está visible, comprobar si está vacío
            const empty = !states[key];
            if (empty) {
                card.classList.add('is-empty');
                card.classList.remove('has-no-active-parents');
                
                // Asegurar que exista el disparador visual de agregar
                let trigger = card.querySelector('.add-ancestor-trigger');
                if (!trigger) {
                    trigger = document.createElement('div');
                    trigger.className = 'add-ancestor-trigger';
                    trigger.innerHTML = `
                        <span class="plus-icon">➕</span>
                        <span class="add-text"></span>
                    `;
                    card.appendChild(trigger);
                }
                
                // Actualizar texto del disparador dinámicamente
                const textEl = trigger.querySelector('.add-text');
                if (textEl) {
                    const BTN_LABELS = {
                        "father": "Padre",
                        "mother": "Madre",
                        "gpf": "Abuelo P.",
                        "gpm": "Abuela P.",
                        "gmf": "Abuelo M.",
                        "gmm": "Abuela M.",
                        "gg1": "Bisabuelo",
                        "gg2": "Bisabuela",
                        "gg3": "Bisabuelo",
                        "gg4": "Bisabuela",
                        "gg5": "Bisabuelo",
                        "gg6": "Bisabuela",
                        "gg7": "Bisabuelo",
                        "gg8": "Bisabuela"
                    };
                    textEl.textContent = BTN_LABELS[key] || config.roleName;
                }
            } else {
                card.classList.remove('is-empty');
                
                // Si no está vacío, comprobar si tiene padres activos para saber si dibujar conector de salida en impresión
                if (!hasActiveParents(key)) {
                    card.classList.add('has-no-active-parents');
                } else {
                    card.classList.remove('has-no-active-parents');
                }
            }
        }
    }
    
    // 3. Ocultar verticalmente los contenedores de ramas vacías (.pedigree-branch) y aplicar clases de composición
    const branches = document.querySelectorAll('.pedigree-branch');
    branches.forEach(branch => {
        const cards = Array.from(branch.querySelectorAll('.pedigree-card'));
        const allHidden = cards.every(c => c.classList.contains('is-hidden'));
        if (allHidden) {
            branch.classList.add('is-hidden');
        } else {
            branch.classList.remove('is-hidden');
        }

        // Evaluar presencia para impresión de conectores
        const maleCard = cards.find(c => c.classList.contains('male'));
        const femaleCard = cards.find(c => c.classList.contains('female'));
        
        const maleEmpty = maleCard ? maleCard.classList.contains('is-empty') : true;
        const femaleEmpty = femaleCard ? femaleCard.classList.contains('is-empty') : true;
        
        branch.classList.remove('branch-has-both', 'branch-has-only-top', 'branch-has-only-bottom', 'branch-has-none');
        
        if (!maleEmpty && !femaleEmpty) {
            branch.classList.add('branch-has-both');
        } else if (!maleEmpty && femaleEmpty) {
            branch.classList.add('branch-has-only-top');
        } else if (maleEmpty && !femaleEmpty) {
            branch.classList.add('branch-has-only-bottom');
        } else {
            branch.classList.add('branch-has-none');
        }
    });

    // Mostrar u ocultar columnas del árbol según si existe algún ancestro definido
    const family = document.querySelector('.family-tree');
    const anyAncestorActive = Object.values(states).some(v => v === true);
    if (family) {
        if (anyAncestorActive) family.classList.remove('specimen-only');
        else family.classList.add('specimen-only');
    }
}

/**
 * Registra el event listener delegativo para clics en ranuras vacías.
 */
function setupTreeClickDelegation() {
    document.addEventListener('click', (e) => {
        // Click en tarjeta vacía existente
        const card = e.target.closest('.pedigree-card.is-empty');
        if (card) {
            e.preventDefault();
            e.stopPropagation();
            const nameEl = card.querySelector('.pedigree-name');
            if (nameEl) {
                const nameId = nameEl.id;
                const key = Object.keys(ANCESTOR_HIERARCHY).find(k => ANCESTOR_HIERARCHY[k].nameId === nameId);
                if (key) addAncestorAndShow(key);
            }
            return;
        }

        // Click en una ranura vacía (slot) que aún no contiene tarjeta
        const slot = e.target.closest('.pedigree-slot');
        if (slot && slot.id && slot.id.startsWith('slot-')) {
            e.preventDefault();
            e.stopPropagation();
            const key = slot.id.replace('slot-', '');
            addAncestorAndShow(key);
        }
    });
    
}

/**
 * Abre el modal premium para ingresar los datos del ancestro.
 */
/**
 * Crea inline la tarjeta del ancestro indicado (sin modal).
 * La tarjeta creada tendrá solo `Nombre` y `ABSID` como campos editables.
 */
function addAncestorAndShow(key) {
    const config = ANCESTOR_HIERARCHY[key];
    if (!config) return;

    const activeData = ANIMAL_REGISTRY[activeAnimalId];
    if (!activeData) return;

    // Inicializar valores por defecto en el registro del animal activo
    activeData[config.nameId] = activeData[config.nameId] && !isFieldEmpty(activeData[config.nameId]) ? activeData[config.nameId] : '[Nombre]';
    activeData[config.regId] = activeData[config.regId] && !isFieldEmpty(activeData[config.regId]) ? activeData[config.regId] : '[ABSID]';

    // Persistir cambios en memoria
    persistRegistryToStorage();

    // Si los elementos ya existen en el DOM, actualizarlos; si no, crear la tarjeta desde la plantilla
    let nameEl = document.getElementById(config.nameId);
    let regEl = document.getElementById(config.regId);

    if (!nameEl || !regEl) {
        const slot = document.getElementById('slot-' + key);
        const tpl = document.getElementById('ancestor-card-template');
        if (slot && tpl) {
            const clone = tpl.content.firstElementChild.cloneNode(true);
            // Role
            const roleSpan = clone.querySelector('.pedigree-role');
            if (roleSpan) roleSpan.textContent = config.roleName.toUpperCase();

            // Name and meta spans
            const nameSpan = clone.querySelector('.pedigree-name');
            const metaSpan = clone.querySelector('.pedigree-meta');
            if (nameSpan) {
                nameSpan.id = config.nameId;
                nameSpan.textContent = activeData[config.nameId] || '[Nombre]';
                nameSpan.classList.add('placeholder-text');
            }
            if (metaSpan) {
                metaSpan.id = config.regId;
                metaSpan.textContent = activeData[config.regId] || '[ABSID]';
                metaSpan.classList.add('placeholder-text');
            }

            // Añadir clase male/female si aplica
            const isMale = !["mother", "gpm", "gmm", "gg2", "gg4", "gg6", "gg8"].includes(key);
            if (isMale) clone.classList.add('male'); else clone.classList.add('female');

            slot.innerHTML = '';
            slot.appendChild(clone);

            nameEl = document.getElementById(config.nameId);
            regEl = document.getElementById(config.regId);
        }
    } else {
        // Ambos existen: actualizarlos
        nameEl.textContent = activeData[config.nameId];
        regEl.textContent = activeData[config.regId];
    }

    // Forzar re-evaluación del árbol y habilitar edición inline
    updatePedigreeTreeInteractivity();
    setupEditableFields();

    // Enfocar el campo de nombre y colocar el cursor al final para edición inmediata
    if (nameEl) {
        nameEl.focus();
        try {
            const range = document.createRange();
            range.selectNodeContents(nameEl);
            range.collapse(false);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
        } catch (err) {
            // ignore
        }
    }
}

/**
 * Colapsa la vista del árbol mostrando únicamente la columna del ejemplar.
 */
function collapseTreeToSpecimen() {
    const family = document.querySelector('.family-tree');
    if (family) family.classList.add('specimen-only');
}

/**
 * Persistencia básica en localStorage para ANIMAL_REGISTRY y estado activo.
 */
function persistRegistryToStorage() {
    try {
        const payload = {
            registry: ANIMAL_REGISTRY,
            active: activeAnimalId,
            history: navigationHistory
        };
        localStorage.setItem('pedigree_registry_v1', JSON.stringify(payload));
    } catch (err) {
        console.warn('No se pudo guardar en localStorage', err);
    }
}

function loadRegistryFromStorage() {
    try {
        const raw = localStorage.getItem('pedigree_registry_v1');
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.registry) {
            // Merge persisted registry into in-memory registry without deleting existing keys
            for (const [k, v] of Object.entries(parsed.registry)) {
                ANIMAL_REGISTRY[k] = v;
            }
        }
        if (parsed.active) activeAnimalId = parsed.active;
        if (Array.isArray(parsed.history)) navigationHistory = parsed.history;
        // Reload UI using possibly updated active animal
        loadAnimalData(activeAnimalId, false);
    } catch (err) {
        console.warn('No se pudo leer registro persistido', err);
    }
}

/**
 * Inserta botones rápidos en la tarjeta principal para añadir padre o madre.
 */
function ensureMainAddButtons() {
    const mainCard = document.querySelector('.pedigree-card.main');
    if (!mainCard) return;

    // Evitar duplicados
    if (mainCard.querySelector('.main-add-buttons')) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'main-add-buttons no-print';
    wrapper.style.display = 'flex';
    wrapper.style.gap = '8px';
    wrapper.style.marginTop = '8px';

    const btnFather = document.createElement('button');
    btnFather.className = 'btn-add-parent';
    btnFather.textContent = '➕ Añadir Padre';
    btnFather.style.padding = '6px 10px';
    btnFather.style.fontSize = '12px';
    btnFather.style.cursor = 'pointer';
    btnFather.addEventListener('click', (e) => {
        e.stopPropagation();
        addAncestorAndShow('father');
    });

    const btnMother = document.createElement('button');
    btnMother.className = 'btn-add-parent';
    btnMother.textContent = '➕ Añadir Madre';
    btnMother.style.padding = '6px 10px';
    btnMother.style.fontSize = '12px';
    btnMother.style.cursor = 'pointer';
    btnMother.addEventListener('click', (e) => {
        e.stopPropagation();
        addAncestorAndShow('mother');
    });

    wrapper.appendChild(btnFather);
    wrapper.appendChild(btnMother);
    mainCard.appendChild(wrapper);
}

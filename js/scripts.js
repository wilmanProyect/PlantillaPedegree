const mainCardNameEl = document.getElementById('main-name');
const mainCardMetaEl = document.getElementById('main-meta');
const medicalHistoryTableBody = document.getElementById('medical-history-table-body');
const addMedicalRowBtn = document.getElementById('add-medical-row-btn');

let activeAnimalId = "zeus";

const ANIMAL_REGISTRY = {
    zeus: {
        "main-name": "Zeus",
        "main-meta": "ABS-001",
        father: "Apolo",
        "father-meta": "ABS-002",
        mother: "Hera",
        "mother-meta": "ABS-003",
    },
};

const SLOT_CONFIG = {
    father: { nameId: "father", metaId: "father-meta", roleName: "PADRE", gender: "M", className: "pedigree-card--male" },
    mother: { nameId: "mother", metaId: "mother-meta", roleName: "MADRE", gender: "F", className: "pedigree-card--female" },
    gpf: { nameId: "gpf", metaId: "gpf-meta", roleName: "ABUELO P.", gender: "M", className: "pedigree-card--male", parentSlot: "father" },
    gpm: { nameId: "gpm", metaId: "gpm-meta", roleName: "ABUELA P.", gender: "F", className: "pedigree-card--female", parentSlot: "father" },
    gmf: { nameId: "gmf", metaId: "gmf-meta", roleName: "ABUELO M.", gender: "M", className: "pedigree-card--male", parentSlot: "mother" },
    gmm: { nameId: "gmm", metaId: "gmm-meta", roleName: "ABUELA M.", gender: "F", className: "pedigree-card--female", parentSlot: "mother" },
};

const CHILD_SLOTS = {
    father: ["gpf", "gpm"],
    mother: ["gmf", "gmm"],
};

function initPedigreeTree() {
    const activeData = getActiveAnimalData();

    if (mainCardNameEl) mainCardNameEl.textContent = activeData["main-name"] || "[Nombre]";
    if (mainCardMetaEl) mainCardMetaEl.textContent = activeData["main-meta"] || "[ABSID]";

    renderAllSlots();
}

function getActiveAnimalData() {
    if (!ANIMAL_REGISTRY[activeAnimalId]) {
        ANIMAL_REGISTRY[activeAnimalId] = {};
    }

    return ANIMAL_REGISTRY[activeAnimalId];
}

function renderAllSlots() {
    Object.keys(SLOT_CONFIG).forEach(renderSlot);
}

function renderSlot(slotId) {
    const slotEl = document.getElementById(`slot-${slotId}`);
    if (!slotEl) return;

    const activeData = getActiveAnimalData();
    const config = SLOT_CONFIG[slotId];
    const hasAncestor = Object.prototype.hasOwnProperty.call(activeData, config.nameId);

    slotEl.innerHTML = "";
    slotEl.hidden = !shouldShowSlot(slotId);

    if (slotEl.hidden) return;

    if (hasAncestor) {
        createAncestorCard(
            slotEl,
            slotId,
            config,
            activeData[config.nameId] || `[${config.roleName}]`,
            activeData[config.metaId] || "[ABSID]",
        );
        return;
    }

    createAddAncestorTrigger(slotEl, slotId, config);
}

function shouldShowSlot(slotId) {
    const config = SLOT_CONFIG[slotId];
    if (!config.parentSlot) return true;

    const activeData = getActiveAnimalData();
    const parentConfig = SLOT_CONFIG[config.parentSlot];

    return Boolean(parentConfig && activeData[parentConfig.nameId]);
}

function createAncestorCard(slotEl, slotId, config, nameValue, metaValue) {
    const template = document.getElementById('ancestor-card-template');
    if (!template) return;

    const clone = document.importNode(template.content, true);
    const card = clone.querySelector('.pedigree-card');
    const roleSpan = clone.querySelector('.ancestor-role');
    const nameSpan = clone.querySelector('.ancestor-name');
    const metaSpan = clone.querySelector('.ancestor-meta');
    const deleteButton = clone.querySelector('.btn-delete-ancestor');

    if (card) card.classList.add(config.className);
    if (roleSpan) roleSpan.textContent = config.roleName;

    if (nameSpan) {
        nameSpan.id = config.nameId;
        nameSpan.textContent = nameValue;
        nameSpan.dataset.placeholder = `[${config.roleName}]`;
    }

    if (metaSpan) {
        metaSpan.id = config.metaId;
        metaSpan.textContent = metaValue;
        metaSpan.dataset.placeholder = "[ABSID]";
    }

    if (deleteButton) {
        deleteButton.dataset.slotId = slotId;
        deleteButton.addEventListener('click', event => {
            const target = event.currentTarget;
            deleteAncestor(target.dataset.slotId);
        });
    }

    slotEl.appendChild(clone);
    setupEditableFields(slotEl);
}

function createAddAncestorTrigger(slotEl, slotId, config) {
    const template = document.getElementById('empty-slot-trigger');
    if (!template) return;

    const clone = document.importNode(template.content, true);
    const addButton = clone.querySelector('.btn-add-ancestor');
    const label = clone.querySelector('.add-ancestor-label');

    if (addButton) {
        addButton.dataset.slotId = slotId;
        addButton.dataset.gender = config.gender;
        addButton.title = `Anadir ${config.roleName.toLowerCase()}`;
        addButton.setAttribute('aria-label', `Anadir ${config.roleName.toLowerCase()}`);
        addButton.addEventListener('click', event => {
            addAncestor(event.currentTarget.dataset.slotId);
        });
    }

    if (label) label.textContent = config.roleName;

    slotEl.appendChild(clone);
}

function addAncestor(slotId) {
    const config = SLOT_CONFIG[slotId];
    if (!config) return;

    const activeData = getActiveAnimalData();

    activeData[config.nameId] = `[${config.roleName}]`;
    activeData[config.metaId] = "[ABSID]";

    renderAllSlots();

    const newNameField = document.getElementById(config.nameId);
    if (newNameField) {
        newNameField.focus();
        document.execCommand('selectAll', false, null);
    }
}

function deleteAncestor(slotId) {
    const config = SLOT_CONFIG[slotId];
    if (!config) return;

    const activeData = getActiveAnimalData();

    deleteChildSlots(slotId);
    delete activeData[config.nameId];
    delete activeData[config.metaId];

    renderAllSlots();
}

function deleteChildSlots(slotId) {
    const activeData = getActiveAnimalData();
    const children = CHILD_SLOTS[slotId] || [];

    children.forEach(childSlotId => {
        deleteChildSlots(childSlotId);

        const childConfig = SLOT_CONFIG[childSlotId];
        if (childConfig) {
            delete activeData[childConfig.nameId];
            delete activeData[childConfig.metaId];
        }
    });
}

function updateDataFromEditable(event) {
    const target = event.target;
    const id = target.id;
    const value = target.textContent.trim();

    if (id && ANIMAL_REGISTRY[activeAnimalId]) {
        ANIMAL_REGISTRY[activeAnimalId][id] = value;
    }

    if (target.dataset.placeholder && value === "") {
        target.textContent = target.dataset.placeholder;
    }
}

function setupEditableFields(container = document) {
    container.querySelectorAll('[contenteditable="true"]').forEach(element => {
        if (element.dataset.editableReady === "true") return;

        element.dataset.editableReady = "true";
        element.addEventListener('blur', updateDataFromEditable);
        element.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                event.target.blur();
            }
        });
    });
}

function setupMainCardEditable() {
    if (mainCardNameEl) {
        mainCardNameEl.setAttribute('contenteditable', 'true');
        mainCardNameEl.dataset.placeholder = '[Nombre]';
    }

    if (mainCardMetaEl) {
        mainCardMetaEl.setAttribute('contenteditable', 'true');
        mainCardMetaEl.dataset.placeholder = '[ABSID]';
    }
}

function addMedicalRow() {
    if (!medicalHistoryTableBody) return;

    const newRow = medicalHistoryTableBody.insertRow();
    newRow.innerHTML = `
        <td><span contenteditable="true" data-placeholder="[DD/MM/AA]"></span></td>
        <td><span contenteditable="true" data-placeholder="[Evento / Control / Vacuna]"></span></td>
        <td><span contenteditable="true" data-placeholder="[Dr. Nombre]"></span></td>
        <td>
            <div class="action-cell-container">
                <span contenteditable="true" data-placeholder="[Observaciones / Detalles]"></span>
                <button class="btn-delete-medical-row no-print" type="button">X</button>
            </div>
        </td>
    `;

    setupEditableFields(newRow);

    const deleteBtn = newRow.querySelector('.btn-delete-medical-row');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', event => {
            event.currentTarget.closest('tr').remove();
        });
    }
}

function setupMedicalHistory() {
    if (addMedicalRowBtn) {
        addMedicalRowBtn.addEventListener('click', addMedicalRow);
    }

    if (medicalHistoryTableBody) {
        medicalHistoryTableBody.addEventListener('click', event => {
            if (event.target.classList.contains('btn-delete-medical-row')) {
                event.target.closest('tr').remove();
            }
        });
    }
}

function setupPdfPrint() {
    const printButton = document.getElementById('print-pdf-btn');
    if (printButton) {
        printButton.addEventListener('click', () => {
            window.print();
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setupMainCardEditable();
    initPedigreeTree();
    setupEditableFields();
    setupMedicalHistory();
    setupPdfPrint();
});

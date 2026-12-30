import {
    SYSTEM_FIELD_GROUPS,
    getSystemFieldsByModule,
    getSystemFieldTypeLabel
} from "./config/systemFields.js";

import {
    renderItemPanel,
    initializeItemPanelEvents
} from "./itemPanel.js";


const ITEM_STORAGE_KEY = "irriga_inventory_items_v1";

let isCreateMenuOpen = false;
let pendingTechnicalFields = [];
let openedItemId = null;
let openedItemType = null;

let currentItemFilters = {
    groupId: "",
    name: "",
    id: ""
};


/* =========================================================
   1. ESTRUTURA E ARMAZENAMENTO
========================================================= */

function emptyItemData() {
    return {
        groups: [],
        primaryItems: [],
        items: [],
        physicalUnits: [],
        movements: []
    };
}


function getItemData() {
    try {
        const saved = localStorage.getItem(ITEM_STORAGE_KEY);

        if (!saved) return emptyItemData();

        const data = JSON.parse(saved);

        return {
            groups: Array.isArray(data.groups)
                ? data.groups.map(group => ({
                    ...group,
                    active: group.active !== false
                }))
                : [],

            primaryItems: Array.isArray(data.primaryItems)
                ? data.primaryItems.map(item => {
                    let identificationMode = item.identificationMode;

                    // Compatibilidade com cadastros anteriores.
                    if (!["individual", "lot", "none"].includes(identificationMode)) {
                        if (item.controlType === "individual") {
                            identificationMode = "individual";
                        } else if (item.identification === "required") {
                            identificationMode = "lot";
                        } else {
                            identificationMode = "none";
                        }
                    }

                    return {
                        ...item,
                        identificationMode,
                        controlType: identificationMode === "individual"
                            ? "individual"
                            : "quantity",
                        identification: identificationMode === "none"
                            ? "none"
                            : "required",
                        unit: item.unit || "UN",
                        isComponent: item.isComponent === true,
                        schemaVersion: item.schemaVersion || 1,
                        technicalFields: Array.isArray(item.technicalFields)
                            ? item.technicalFields
                            : [],
                        active: item.active !== false
                    };
                })
                : [],

            items: Array.isArray(data.items)
                ? data.items.map(item => ({
                    ...item,
                    attributes: item.attributes || {},
                    schemaVersion: item.schemaVersion || 1,
                    schemaSnapshot: item.schemaSnapshot || null,
                    active: item.active !== false
                }))
                : [],

            physicalUnits: Array.isArray(data.physicalUnits)
                ? data.physicalUnits
                : [],

            movements: Array.isArray(data.movements)
                ? data.movements
                : []
        };

    } catch (error) {
        console.error("Erro ao carregar os itens:", error);
        return emptyItemData();
    }
}


function saveItemData(data) {
    localStorage.setItem(
        ITEM_STORAGE_KEY,
        JSON.stringify(data)
    );
}


function createInternalId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}


function escapeItemHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


/* =========================================================
   1.1. IDENTIFICAÇÃO FÍSICA
========================================================= */

function normalizePhysicalId(value) {
    return String(value ?? "")
        .trim()
        .toUpperCase();
}


function isPhysicalIdInUse(data, physicalId, ignoredUnitId = null) {
    const normalizedId = normalizePhysicalId(physicalId);

    if (!normalizedId) return false;

    const registeredInPhysicalUnits = data.physicalUnits.some(unit => {
        if (ignoredUnitId && unit.id === ignoredUnitId) {
            return false;
        }

        return normalizePhysicalId(unit.physicalId) === normalizedId;
    });

    if (registeredInPhysicalUnits) return true;

    const registeredInItems = data.items.some(item => {
        return normalizePhysicalId(item.physicalId) === normalizedId;
    });

    if (registeredInItems) return true;

    return data.items.some(item => {
        if (!Array.isArray(item.units)) return false;

        return item.units.some(unit =>
            normalizePhysicalId(unit.physicalId) === normalizedId
        );
    });
}


/* =========================================================
   2. CONSULTAS
========================================================= */

function getGroupById(data, groupId) {
    return data.groups.find(group => group.id === groupId);
}


function getPrimaryById(data, primaryId) {
    return data.primaryItems.find(item => item.id === primaryId);
}


function getPrimaryGroupName(data, primary) {
    const group = getGroupById(data, primary.groupId);

    return group ? group.name : "Grupo não definido";
}


function getItemIdentification(data, item) {
    const ids = [];

    if (item.physicalId) {
        ids.push(item.physicalId);
    }

    data.physicalUnits.forEach(unit => {
        if (
            unit.itemId === item.id ||
            unit.variableItemId === item.id
        ) {
            if (unit.physicalId) {
                ids.push(unit.physicalId);
            }
        }
    });

    if (Array.isArray(item.units)) {
        item.units.forEach(unit => {
            if (unit.physicalId) {
                ids.push(unit.physicalId);
            }
        });
    }

    return [...new Set(
        ids.map(normalizePhysicalId).filter(Boolean)
    )].join(", ");
}


/* =========================================================
   3. FILTROS
========================================================= */

function getFilteredData(data, filters = {}) {
    const groupFilter = filters.groupId || "";

    const nameFilter = String(filters.name || "")
        .trim()
        .toLowerCase();

    const idFilter = normalizePhysicalId(filters.id || "");

    const primaryItems = data.primaryItems.filter(primary => {
        const groupMatches = !groupFilter ||
            primary.groupId === groupFilter;

        const nameMatches = !nameFilter ||
            String(primary.name || "")
                .toLowerCase()
                .includes(nameFilter);

        return groupMatches && nameMatches;
    });

    const items = data.items.filter(item => {
        const primary = getPrimaryById(data, item.primaryItemId);

        if (!primary) return false;

        const groupMatches = !groupFilter ||
            primary.groupId === groupFilter;

        const nameMatches = !nameFilter ||
            String(item.name || "")
                .toLowerCase()
                .includes(nameFilter);

        const idMatches = !idFilter ||
            getItemIdentification(data, item)
                .toUpperCase()
                .includes(idFilter);

        return groupMatches && nameMatches && idMatches;
    });

    return {
        primaryItems: idFilter ? [] : primaryItems,
        items
    };
}


/* =========================================================
   4. LISTA PLANA
========================================================= */

function formatItemDate(date) {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return parsedDate.toLocaleDateString("pt-BR");
}


function renderItemTableRow({
    type,
    id,
    name,
    primaryName,
    groupName,
    date,
    physicalId,
    active,
    isComponent
}) {
    const isPrimary = type === "primary";
    const inactive = active === false;

    return `
        <tr
            class="item-table-row ${inactive ? "item-row-inactive" : ""}"
            data-item-open
            data-item-id="${escapeItemHTML(id)}"
            data-item-type="${type}"
            tabindex="0"
            role="button"
        >
            <td>
                <span class="item-type-marker ${isPrimary
            ? "item-type-primary"
            : "item-type-variable"
        }">
                    ${isPrimary ? "P" : "V"}
                </span>

                ${isComponent
            ? `
                        <span
                            class="item-component-marker"
                            style="
                                display: inline-flex;
                                align-items: center;
                                justify-content: center;
                                width: 22px;
                                height: 22px;
                                margin-left: 5px;
                                border-radius: 6px;
                                background: #FFF0DF;
                                color: #E98220;
                                font-size: 11px;
                                font-weight: 700;
                            "
                        >
                            C
                        </span>
                    `
            : ""}
            </td>

            <td>
                <strong>${escapeItemHTML(name)}</strong>

                ${inactive
            ? '<span class="item-inactive-label">Desativado</span>'
            : ""}
            </td>

            <td>${escapeItemHTML(primaryName || "—")}</td>
            <td>${escapeItemHTML(groupName || "—")}</td>
            <td>${formatItemDate(date)}</td>
            <td>${escapeItemHTML(physicalId || "—")}</td>
        </tr>
    `;
}


function renderItemList(data, filters = {}) {
    const filtered = getFilteredData(data, filters);
    const rows = [];

    filtered.primaryItems.forEach(primary => {
        rows.push({
            type: "primary",
            id: primary.id,
            name: primary.name,
            primaryName: "—",
            groupName: getPrimaryGroupName(data, primary),
            date: primary.createdAt,
            physicalId: getItemIdentification(data, primary),
            active: primary.active,
            isComponent: primary.isComponent === true
        });
    });

    filtered.items.forEach(item => {
        const primary = getPrimaryById(data, item.primaryItemId);

        if (!primary) return;

        rows.push({
            type: "variable",
            id: item.id,
            name: item.name,
            primaryName: primary.name,
            groupName: getPrimaryGroupName(data, primary),
            date: item.createdAt,
            physicalId: getItemIdentification(data, item),
            active: item.active,
            isComponent: primary.isComponent === true
        });
    });

    rows.sort((a, b) =>
        String(a.name || "").localeCompare(
            String(b.name || ""),
            "pt-BR",
            { sensitivity: "base" }
        )
    );

    if (!rows.length) {
        return `
            <div class="item-empty-state">
                <strong>Nenhum item encontrado</strong>
                <p>Verifique os filtros ou cadastre um novo item.</p>
            </div>
        `;
    }

    return `
        <div class="item-table-container">
            <table class="item-table">
                <thead>
                    <tr>
                        <th>Tipo</th>
                        <th>Nome</th>
                        <th>Item primário</th>
                        <th>Grupo</th>
                        <th>Data de cadastro</th>
                        <th>ID</th>
                    </tr>
                </thead>

                <tbody>
                    ${rows.map(row => renderItemTableRow(row)).join("")}
                </tbody>
            </table>
        </div>
    `;
}


/* =========================================================
   5. FILTRO DE GRUPOS
========================================================= */

function renderGroupFilter(data) {
    return `
        <option value="">Todos os grupos</option>

        ${data.groups
            .filter(group => group.active !== false)
            .map(group => `
                <option value="${escapeItemHTML(group.id)}">
                    ${escapeItemHTML(group.name)}
                </option>
            `).join("")}
    `;
}


/* =========================================================
   6. MODAL DE GRUPO
========================================================= */

function renderGroupModal(data) {
    return `
        <div class="item-modal-backdrop"
             data-modal="group"
             hidden>

            <div class="item-modal">
                <div class="item-modal-header">
                    <div>
                        <h2>Criar grupo</h2>
                        <p>Organize seus itens por categorias.</p>
                    </div>

                    <button
                        type="button"
                        class="item-modal-close"
                        data-action="close-modal">
                        ×
                    </button>
                </div>

                <form data-form="group">
                    <div class="item-form-field">
                        <label for="item-group-name">
                            Nome do grupo
                        </label>

                        <input
                            id="item-group-name"
                            name="name"
                            type="text"
                            required
                            placeholder="Ex.: Energia">
                    </div>

                    <div class="item-form-field">
                        <label for="item-group-parent">
                            Grupo principal
                        </label>

                        <select
                            id="item-group-parent"
                            name="parentId">

                            <option value="">
                                Nenhum — criar grupo principal
                            </option>

                            ${data.groups
            .filter(group => group.active !== false)
            .map(group => `
                                    <option value="${escapeItemHTML(group.id)}">
                                        ${escapeItemHTML(group.name)}
                                    </option>
                                `).join("")}
                        </select>
                    </div>

                    <div class="item-modal-footer">
                        <button
                            type="button"
                            class="item-secondary-button"
                            data-action="close-modal">
                            Cancelar
                        </button>

                        <button
                            type="submit"
                            class="item-primary-button">
                            Criar grupo
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;
}


/* =========================================================
   7. BIBLIOTECA DE PARÂMETROS
========================================================= */

function renderSystemFieldSelector() {
    const container = document.getElementById(
        "system-field-selector"
    );

    if (!container) return;

    const availableFields = getSystemFieldsByModule("inventory");

    container.innerHTML = SYSTEM_FIELD_GROUPS.map(group => {
        const groupFields = availableFields.filter(
            field => field.group === group.id
        );

        if (!groupFields.length) return "";

        return `
            <div class="system-field-group">
                <div class="system-field-group-heading">
                    <strong>${escapeItemHTML(group.label)}</strong>
                </div>

                <div class="system-field-options">
                    ${groupFields.map(field => {
            const selected = pendingTechnicalFields.find(
                item => item.systemFieldId === field.id
            );

            return `
                            <div class="system-field-option">
                                <label class="system-field-select">
                                    <input
                                        type="checkbox"
                                        data-system-field-select
                                        value="${escapeItemHTML(field.id)}"
                                        ${selected ? "checked" : ""}
                                    >

                                    <span>
                                        ${escapeItemHTML(field.label)}
                                    </span>
                                </label>

                                <span class="system-field-type">
                                    ${escapeItemHTML(
                getSystemFieldTypeLabel(field.type)
            )}
                                </span>

                                <label class="system-field-required">
                                    <input
                                        type="checkbox"
                                        data-system-field-required
                                        value="${escapeItemHTML(field.id)}"
                                        ${selected?.required ? "checked" : ""}
                                        ${selected ? "" : "disabled"}
                                    >
                                    Obrigatório
                                </label>
                            </div>
                        `;
        }).join("")}
                </div>
            </div>
        `;
    }).join("") || `
        <div class="item-form-hint">
            Nenhum parâmetro disponível para este módulo.
        </div>
    `;
}


function toggleSystemField(fieldId, checked) {
    if (checked) {
        const field = getSystemFieldsByModule("inventory")
            .find(item => item.id === fieldId);

        if (!field) return;

        if (pendingTechnicalFields.some(
            item => item.systemFieldId === fieldId
        )) return;

        pendingTechnicalFields.push({
            id: field.id,
            systemFieldId: field.id,
            label: field.label,
            name: field.label,
            group: field.group,
            type: field.type,
            typeLabel: getSystemFieldTypeLabel(field.type),
            required: false,
            options: Array.isArray(field.options)
                ? [...field.options]
                : [],
            unit: field.unit || null,
            reference: field.reference
                ? { ...field.reference }
                : null
        });

    } else {
        pendingTechnicalFields = pendingTechnicalFields.filter(
            item => item.systemFieldId !== fieldId
        );
    }

    renderSystemFieldSelector();
}


function updateSystemFieldRequired(fieldId, required) {
    const field = pendingTechnicalFields.find(
        item => item.systemFieldId === fieldId
    );

    if (field) {
        field.required = required;
    }
}


/* =========================================================
   8. MODAL DE ITEM PRIMÁRIO
========================================================= */

function renderPrimaryModal(data) {
    return `
        <div class="item-modal-backdrop"
             data-modal="primary"
             hidden>

            <div class="item-modal">
                <div class="item-modal-header">
                    <div>
                        <h2>Criar item primário</h2>
                        <p>Defina as características e regras do item.</p>
                    </div>

                    <button
                        type="button"
                        class="item-modal-close"
                        data-action="close-modal">
                        ×
                    </button>
                </div>

                <form data-form="primary">
                    <div class="item-form-field">
                        <label for="primary-group">Grupo</label>

                        <select
                            id="primary-group"
                            name="groupId"
                            required>

                            <option value="">Selecione um grupo</option>

                            ${data.groups
            .filter(group => group.active !== false)
            .map(group => `
                                    <option value="${escapeItemHTML(group.id)}">
                                        ${escapeItemHTML(group.name)}
                                    </option>
                                `).join("")}
                        </select>
                    </div>

                    <<div class="item-form-field">
    <label for="primary-identification-mode">
        Identificação do item
    </label>

    <select
        id="primary-identification-mode"
        name="identificationMode"
        required>

        <option value="individual">ID individual</option>
        <option value="lot">ID de lote</option>
        <option value="none">Sem ID</option>
    </select>

    <small>
        Define como as unidades serão identificadas e movimentadas no estoque.
    </small>
</div>

<div class="item-form-field" data-unit-field>
    <label for="primary-unit">Unidade de medida</label>

    <select id="primary-unit" name="unit">
        <option value="UN">Unidade (UN)</option>
        <option value="KG">Quilograma (KG)</option>
        <option value="G">Grama (G)</option>
        <option value="M">Metro (M)</option>
        <option value="CM">Centímetro (CM)</option>
        <option value="L">Litro (L)</option>
        <option value="ML">Mililitro (ML)</option>
        <option value="M²">Metro quadrado (M²)</option>
    </select>
</div>

                    <div class="item-form-field">
                        <label for="primary-identification">
                            Identificação física
                        </label>

                        <select
                            id="primary-identification"
                            name="identification">

                            <option value="none">Não utiliza ID físico</option>
                            <option value="optional">ID físico opcional</option>
                            <option value="required">ID físico obrigatório</option>
                        </select>

                        <small>
                            Essa regra será aplicada quando uma unidade
                            física for identificada. Não cria entrada no estoque.
                        </small>
                    </div>

                    <div class="item-form-field">
                        <label class="item-component-option">
                            <input
                                type="checkbox"
                                name="isComponent"
                            >

                            <span>Componente</span>

                            <span
                                class="item-component-marker"
                                style="
                                    display: inline-flex;
                                    align-items: center;
                                    justify-content: center;
                                    width: 22px;
                                    height: 22px;
                                    border-radius: 6px;
                                    background: #FFF0DF;
                                    color: #E98220;
                                    font-size: 11px;
                                    font-weight: 700;
                                "
                            >
                                C
                            </span>
                        </label>
                    </div>

                    <div class="item-technical-section">
                        <div class="item-technical-heading">
                            <div>
                                <strong>Parâmetros técnicos</strong>

                                <small>
                                    Selecione os parâmetros da biblioteca
                                    que serão utilizados neste item primário.
                                </small>
                            </div>
                        </div>

                        <div id="system-field-selector">
                            <div class="item-form-hint">
                                Carregando parâmetros do sistema...
                            </div>
                        </div>
                    </div>

                    <div class="item-form-field">
                        <label for="primary-description">Descrição</label>

                        <textarea
                            id="primary-description"
                            name="description"
                            rows="3"
                            placeholder="Descreva as características do item."></textarea>
                    </div>

                    <div class="item-modal-footer">
                        <button
                            type="button"
                            class="item-secondary-button"
                            data-action="close-modal">
                            Cancelar
                        </button>

                        <button
                            type="submit"
                            class="item-primary-button">
                            Criar item primário
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;
}


/* =========================================================
   9. MODAL DE ITEM VARIÁVEL
========================================================= */

function renderVariableModal(data) {
    const activePrimaryItems = data.primaryItems.filter(
        item => item.active !== false
    );

    return `
        <div class="item-modal-backdrop"
             data-modal="variable"
             hidden>

            <div class="item-modal">
                <div class="item-modal-header">
                    <div>
                        <h2>Criar item</h2>
                        <p>Cadastre uma variação de um item primário.</p>
                    </div>

                    <button
                        type="button"
                        class="item-modal-close"
                        data-action="close-modal">
                        ×
                    </button>
                </div>

                <form data-form="variable">
                    <div class="item-form-field">
                        <label for="variable-primary">Item primário</label>

                        <select
                            id="variable-primary"
                            name="primaryItemId"
                            required>

                            <option value="">
                                Selecione um item primário
                            </option>

                            ${activePrimaryItems.map(primary => `
                                <option value="${escapeItemHTML(primary.id)}">
                                    ${escapeItemHTML(primary.name)}
                                    — ${escapeItemHTML(
        getPrimaryGroupName(data, primary)
    )}
                                </option>
                            `).join("")}
                        </select>
                    </div>

                    <div class="item-form-field">
                        <label for="variable-name">Nome do item</label>

                        <input
                            id="variable-name"
                            name="name"
                            type="text"
                            required
                            placeholder="Ex.: Bateria 1850 mAh">
                    </div>

                    <div
                        class="item-form-field"
                        id="variable-physical-id-field"
                        hidden>

                        <label for="variable-physical-id">
                            ID físico
                        </label>

                        <input
                            id="variable-physical-id"
                            name="physicalId"
                            type="text"
                            autocomplete="off"
                            placeholder="Informe o identificador físico">

                        <small id="variable-physical-id-hint">
                            Informe o ID exclusivo desta unidade física.
                        </small>
                    </div>

                    <div class="item-form-field">
                        <label>Tipo de controle</label>

                        <div
                            class="item-form-hint"
                            data-variable-control-info>
                            Selecione um item primário para visualizar
                            o tipo de controle definido.
                        </div>
                    </div>

                    <div class="item-form-field">
                        <label>Parâmetros técnicos</label>

                        <div id="variable-technical-fields">
                            <div class="item-form-hint">
                                Selecione um item primário para visualizar
                                seus parâmetros.
                            </div>
                        </div>
                    </div>

                    <div class="item-form-field">
                        <label>Estoque</label>

                        <div class="item-form-hint">
                            Este cadastro não adiciona quantidade nem
                            unidades ao estoque.

                            Entradas, saídas e transferências são
                            registradas exclusivamente em Movimentação.
                        </div>
                    </div>

                    <div class="item-modal-footer">
                        <button
                            type="button"
                            class="item-secondary-button"
                            data-action="close-modal">
                            Cancelar
                        </button>

                        <button
                            type="submit"
                            class="item-primary-button">
                            Criar item
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;
}


/* =========================================================
   10. TELA PRINCIPAL
========================================================= */

export function renderInventoryItems() {
    const data = getItemData();

    const totalRecords =
        data.primaryItems.filter(item => item.active !== false).length +
        data.items.filter(item => item.active !== false).length;

    return `
        <div class="inventory-items-page">

            <div class="inventory-items-heading">
                <div>
                    <h2>Cadastro de itens</h2>

                    <p>
                        Organize grupos, defina itens primários e
                        cadastre suas variações.
                    </p>
                </div>

                <div class="item-create-container">
                    <button
                        type="button"
                        class="item-create-button"
                        data-action="toggle-create-menu">
                        + Criar
                    </button>

                    <div class="item-create-menu ${isCreateMenuOpen ? "is-open" : ""
        }">

                        <button
                            type="button"
                            data-action="open-group">

                            <span class="item-type-marker item-type-group">
                                G
                            </span>

                            Grupo
                        </button>

                        <button
                            type="button"
                            data-action="open-primary">

                            <span class="item-type-marker item-type-primary">
                                P
                            </span>

                            Item primário
                        </button>

                        <button
                            type="button"
                            data-action="open-variable"
                            ${activePrimaryAvailable(data) ? "" : "disabled"}>

                            <span class="item-type-marker item-type-variable">
                                V
                            </span>

                            Item
                        </button>
                    </div>
                </div>
            </div>

            <section class="item-search-section">

                <div class="item-search-field">
                    <label for="filter-item-group">Grupo</label>

                    <select id="filter-item-group">
                        ${renderGroupFilter(data)}
                    </select>
                </div>

                <div class="item-search-field">
                    <label for="filter-item-name">Nome</label>

                    <input
                        id="filter-item-name"
                        type="text"
                        placeholder="Buscar pelo nome">
                </div>

                <div class="item-search-field">
                    <label for="filter-item-id">ID</label>

                    <input
                        id="filter-item-id"
                        type="text"
                        placeholder="Buscar pelo ID físico">
                </div>
            </section>

            <section class="item-groups-section">

                <div class="item-section-heading">
                    <div>
                        <h3>Itens cadastrados</h3>
                        <p>Lista de itens primários e variáveis.</p>
                    </div>

                    <span class="item-group-count">
                        ${totalRecords} registros
                    </span>
                </div>

                <div id="item-list">
                    ${renderItemList(data, currentItemFilters)}
                </div>
            </section>
        </div>

        ${renderGroupModal(data)}
        ${renderPrimaryModal(data)}
        ${renderVariableModal(data)}

        <div
            id="item-details-panel"
            class="item-details-panel"
            hidden>
        </div>
    `;
}


function activePrimaryAvailable(data) {
    return data.primaryItems.some(
        item => item.active !== false
    );
}


/* =========================================================
   11. CRIAÇÃO DE GRUPOS
========================================================= */

function createItemGroup(form) {
    const data = getItemData();
    const formData = new FormData(form);

    const name = String(
        formData.get("name") || ""
    ).trim();

    const parentId = String(
        formData.get("parentId") || ""
    );

    if (!name) {
        alert("Informe o nome do grupo.");
        return;
    }

    if (parentId) {
        const parent = getGroupById(data, parentId);

        if (!parent || parent.active === false) {
            alert("O grupo principal selecionado não está disponível.");
            return;
        }
    }

    const duplicate = data.groups.some(group =>
        String(group.name || "").trim().toLowerCase() ===
        name.toLowerCase() &&
        (group.parentId || "") === parentId
    );

    if (duplicate) {
        alert("Já existe um grupo com esse nome nessa organização.");
        return;
    }

    const now = new Date().toISOString();

    data.groups.push({
        id: createInternalId(),
        name,
        parentId: parentId || null,
        active: true,
        createdAt: now,
        updatedAt: now
    });

    saveItemData(data);

    currentItemFilters = {
        groupId: "",
        name: "",
        id: ""
    };

    isCreateMenuOpen = false;

    refreshItemPage();
}


/* =========================================================
   12. CRIAÇÃO DE ITEM PRIMÁRIO
========================================================= */

function createPrimaryItem(form) {
    const data = getItemData();
    const formData = new FormData(form);

    const groupId = String(formData.get("groupId") || "");
    const name = String(formData.get("name") || "").trim();

    const identificationMode = String(
        formData.get("identificationMode") || "none"
    );

    const unit = String(formData.get("unit") || "UN");
    const description = String(
        formData.get("description") || ""
    ).trim();

    const isComponent = formData.get("isComponent") === "on";

    if (!groupId || !name) {
        alert("Preencha o grupo e o nome do item primário.");
        return;
    }

    if (!["individual", "lot", "none"].includes(identificationMode)) {
        alert("Modalidade de identificação inválida.");
        return;
    }

    const group = getGroupById(data, groupId);

    if (!group || group.active === false) {
        alert("O grupo selecionado não está disponível.");
        return;
    }

    const duplicate = data.primaryItems.some(item =>
        item.groupId === groupId &&
        String(item.name || "").trim().toLowerCase() ===
        name.toLowerCase()
    );

    if (duplicate) {
        alert("Já existe um item primário com esse nome nesse grupo.");
        return;
    }

    const now = new Date().toISOString();

    const technicalFields = pendingTechnicalFields.map(field => ({
        id: field.systemFieldId,
        systemFieldId: field.systemFieldId,
        name: field.label,
        label: field.label,
        group: field.group,
        type: field.type,
        typeLabel: getSystemFieldTypeLabel(field.type),
        required: Boolean(field.required),
        options: [...(field.options || [])],
        unit: field.unit || null,
        reference: field.reference
            ? { ...field.reference }
            : null
    }));

    data.primaryItems.push({
        id: createInternalId(),
        groupId,
        name,

        identificationMode,

        // Mantidos para compatibilidade com os módulos anteriores.
        controlType: identificationMode === "individual"
            ? "individual"
            : "quantity",

        identification: identificationMode === "none"
            ? "none"
            : "required",

        isComponent,

        unit: identificationMode === "individual"
            ? "UN"
            : unit,

        description,
        schemaVersion: 1,
        technicalFields,
        active: true,
        createdAt: now,
        updatedAt: now
    });

    saveItemData(data);

    pendingTechnicalFields = [];
    isCreateMenuOpen = false;

    closeItemModals();
    refreshItemPage();
}


/* =========================================================
   13. CRIAÇÃO DE ITEM VARIÁVEL
========================================================= */

function createVariableItem(form) {
    const data = getItemData();
    const formData = new FormData(form);

    const primaryItemId = String(
        formData.get("primaryItemId") || ""
    );

    const name = String(
        formData.get("name") || ""
    ).trim();

    const physicalId = normalizePhysicalId(
        formData.get("physicalId") || ""
    );

    const primary = getPrimaryById(data, primaryItemId);

    if (!primary || primary.active === false || !name) {
        alert("Selecione um item primário ativo e informe o nome.");
        return;
    }

    const identificationMode = primary.identificationMode || (
        primary.controlType === "individual"
            ? "individual"
            : primary.identification === "required"
                ? "lot"
                : "none"
    );

    const requiresPhysicalId =
        identificationMode === "individual" ||
        identificationMode === "lot";

    if (requiresPhysicalId && !physicalId) {
        alert(
            identificationMode === "lot"
                ? "Informe o ID do lote."
                : "Informe o ID exclusivo desta unidade física."
        );

        document.getElementById("variable-physical-id")?.focus();
        return;
    }

    if (!requiresPhysicalId && physicalId) {
        alert("Este item não utiliza identificação física.");
        return;
    }

    if (
        physicalId &&
        isPhysicalIdInUse(data, physicalId)
    ) {
        alert(
            "Este ID já está cadastrado. " +
            "Cada ID só pode pertencer a um item por vez."
        );

        document.getElementById("variable-physical-id")?.focus();
        return;
    }

    const duplicate = identificationMode === "none" &&
        data.items.some(item =>
            item.primaryItemId === primaryItemId &&
            String(item.name || "").trim().toLowerCase() ===
            name.toLowerCase()
        );

    if (duplicate) {
        alert(
            "Já existe uma variável com esse nome para o item primário."
        );

        return;
    }

    const technicalFields = primary.technicalFields || [];
    const attributes = {};

    technicalFields.forEach(field => {
        const value = formData.get(`attribute_${field.id}`);
        attributes[field.id] = value === null ? "" : value;
    });

    const missingRequired = technicalFields.filter(field => {
        if (!field.required) return false;

        const value = attributes[field.id];

        return (
            value === "" ||
            value === null ||
            value === undefined
        );
    });

    if (missingRequired.length) {
        alert(
            "Preencha os parâmetros obrigatórios: " +
            missingRequired.map(field => field.label).join(", ")
        );

        return;
    }

    const now = new Date().toISOString();
    const variableId = createInternalId();

    const variableItem = {
        id: variableId,
        primaryItemId,
        name,
        physicalId: physicalId || null,
        identificationMode,
        attributes,

        schemaVersion: primary.schemaVersion || 1,

        schemaSnapshot: {
            controlType: identificationMode === "individual"
                ? "individual"
                : "quantity",

            identification: identificationMode === "none"
                ? "none"
                : "required",

            identificationMode,
            unit: identificationMode === "individual"
                ? "UN"
                : primary.unit || "UN",

            technicalFields: technicalFields.map(field => ({
                ...field,
                options: [...(field.options || [])],
                reference: field.reference
                    ? { ...field.reference }
                    : null
            }))
        },

        active: true,
        createdAt: now,
        updatedAt: now
    };

    data.items.push(variableItem);

    if (physicalId) {
        data.physicalUnits.push({
            id: createInternalId(),
            itemId: variableId,
            variableItemId: variableId,
            physicalId,
            identificationType: identificationMode,
            active: true,
            createdAt: now,
            updatedAt: now
        });
    }

    saveItemData(data);

    closeItemModals();
    refreshItemPage();
}


/* =========================================================
   14. APLICAÇÃO DOS FILTROS
========================================================= */

function applyItemFilters() {
    currentItemFilters = {
        groupId: document.getElementById(
            "filter-item-group"
        )?.value || "",

        name: document.getElementById(
            "filter-item-name"
        )?.value || "",

        id: document.getElementById(
            "filter-item-id"
        )?.value || ""
    };

    const data = getItemData();
    const list = document.getElementById("item-list");

    if (!list) return;

    list.innerHTML = renderItemList(
        data,
        currentItemFilters
    );
}


/* =========================================================
   15. FORMULÁRIO DE VARIÁVEL
========================================================= */

function updateVariableForm() {
    const data = getItemData();

    const primaryId = document.getElementById(
        "variable-primary"
    )?.value;

    const info = document.querySelector(
        "[data-variable-control-info]"
    );

    const fieldsContainer = document.getElementById(
        "variable-technical-fields"
    );

    const physicalIdField = document.getElementById(
        "variable-physical-id-field"
    );

    const physicalIdInput = document.getElementById(
        "variable-physical-id"
    );

    const physicalIdHint = document.getElementById(
        "variable-physical-id-hint"
    );

    if (!info || !fieldsContainer) return;

    const primary = getPrimaryById(data, primaryId);

    if (!primary || primary.active === false) {
        info.textContent =
            "Selecione um item primário ativo para visualizar a identificação.";

        fieldsContainer.innerHTML = `
            <div class="item-form-hint">
                Selecione um item primário para visualizar seus parâmetros.
            </div>
        `;

        if (physicalIdField) {
            physicalIdField.hidden = true;
        }

        if (physicalIdInput) {
            physicalIdInput.required = false;
            physicalIdInput.disabled = true;
            physicalIdInput.value = "";
        }

        return;
    }

    const mode = primary.identificationMode || (
        primary.controlType === "individual"
            ? "individual"
            : primary.identification === "required"
                ? "lot"
                : "none"
    );

    const modeLabels = {
        individual: "ID individual — cada unidade terá seu próprio identificador.",
        lot: "ID de lote — o identificador representa um conjunto de unidades.",
        none: `Sem ID — controle quantitativo pela unidade ${primary.unit || "UN"}.`
    };

    info.textContent = modeLabels[mode];

    const usesPhysicalId =
        mode === "individual" || mode === "lot";

    if (physicalIdField) {
        physicalIdField.hidden = !usesPhysicalId;
    }

    if (physicalIdInput) {
        physicalIdInput.required = usesPhysicalId;
        physicalIdInput.disabled = !usesPhysicalId;

        if (!usesPhysicalId) {
            physicalIdInput.value = "";
        }
    }

    const physicalIdLabel = document.querySelector(
        'label[for="variable-physical-id"]'
    );

    if (physicalIdLabel) {
        physicalIdLabel.textContent = mode === "lot"
            ? "ID do lote"
            : "ID físico";
    }

    if (physicalIdHint) {
        physicalIdHint.textContent = mode === "individual"
            ? "Informe o ID exclusivo desta unidade física."
            : mode === "lot"
                ? "Informe o identificador exclusivo deste lote."
                : "";
    }

    const fields = primary.technicalFields || [];

    if (!fields.length) {
        fieldsContainer.innerHTML = `
            <div class="item-form-hint">
                Este item primário não possui parâmetros técnicos selecionados.
            </div>
        `;

        return;
    }

    fieldsContainer.innerHTML = fields.map(field => {
        const fieldId = `attribute_${field.id}`;

        const type = String(
            field.type || "TEXT"
        ).toUpperCase();

        const required = field.required ? "required" : "";

        let input = "";

        if (type === "LIST") {
            input = `
                <select name="${escapeItemHTML(fieldId)}" ${required}>
                    <option value="">Selecione</option>

                    ${(field.options || []).map(option => `
                        <option value="${escapeItemHTML(option)}">
                            ${escapeItemHTML(option)}
                        </option>
                    `).join("")}
                </select>
            `;

        } else if (type === "BOOLEAN") {
            input = `
                <select name="${escapeItemHTML(fieldId)}" ${required}>
                    <option value="">Selecione</option>
                    <option value="true">Sim</option>
                    <option value="false">Não</option>
                </select>
            `;

        } else if (type === "REFERENCE") {
            input = `
                <select name="${escapeItemHTML(fieldId)}" disabled>
                    <option value="">
                        Cadastro vinculado ainda não disponível
                    </option>
                </select>

                <small>
                    Este parâmetro depende da integração com o cadastro
                    de ${escapeItemHTML(
                field.reference?.entity || "registros"
            )}.
                </small>
            `;

        } else {
            const inputTypes = {
                TEXT: "text",
                INTEGER: "number",
                DECIMAL: "number",
                DATE: "date",
                CURRENCY: "number"
            };

            const inputType = inputTypes[type] || "text";

            const step = type === "INTEGER"
                ? 'step="1"'
                : ["DECIMAL", "CURRENCY"].includes(type)
                    ? 'step="0.01"'
                    : "";

            input = `
                <input
                    type="${inputType}"
                    name="${escapeItemHTML(fieldId)}"
                    ${step}
                    ${required}
                    placeholder="Informe ${escapeItemHTML(
                String(field.label || field.name || "").toLowerCase()
            )}"
                >
            `;
        }

        return `
            <div class="item-form-field">
                <label for="${escapeItemHTML(fieldId)}">
                    ${escapeItemHTML(field.label || field.name)}

                    ${field.unit
                ? `(${escapeItemHTML(field.unit)})`
                : ""}

                    ${field.required
                ? '<span class="item-required-mark">*</span>'
                : ""}
                </label>

                ${input}

                <small>
                    ${escapeItemHTML(getSystemFieldTypeLabel(type))}
                    · ${field.required ? "Obrigatório" : "Opcional"}
                </small>
            </div>
        `;
    }).join("");
}


/* =========================================================
   16. CONTROLE DO ITEM PRIMÁRIO
========================================================= */

function updatePrimaryControlFields() {
    const identificationMode = document.getElementById(
        "primary-identification-mode"
    )?.value;

    const unitField = document.querySelector(
        "[data-unit-field]"
    );

    if (unitField) {
        unitField.hidden = identificationMode === "individual";
    }
}


/* =========================================================
   17. MODAIS
========================================================= */

function openItemModal(name) {
    const modal = document.querySelector(`[data-modal="${name}"]`);

    if (!modal) return;

    isCreateMenuOpen = false;

    document.querySelector(".item-create-menu")
        ?.classList.remove("is-open");

    if (name === "primary") {
        pendingTechnicalFields = [];

        renderSystemFieldSelector();
        updatePrimaryControlFields();
    }

    modal.removeAttribute("hidden");

    if (name === "variable") {
        updateVariableForm();
    }
}


function closeItemModals() {
    document.querySelectorAll("[data-modal]").forEach(modal => {
        modal.setAttribute("hidden", "");
    });

    isCreateMenuOpen = false;

    document.querySelector(".item-create-menu")
        ?.classList.remove("is-open");
}


/* =========================================================
   18. ABERTURA E FECHAMENTO DO PAINEL
========================================================= */

function openItemDetails(itemId, itemType) {
    const data = getItemData();

    let item = null;

    if (itemType === "primary") {
        item = data.primaryItems.find(
            entry => entry.id === itemId
        );

    } else if (itemType === "variable") {
        item = data.items.find(
            entry => entry.id === itemId
        );
    }

    if (!item) {
        console.error("Item não encontrado:", itemId, itemType);
        return;
    }

    openedItemId = itemId;
    openedItemType = itemType;

    const panel = document.getElementById("item-details-panel");

    if (!panel) {
        console.error("Elemento #item-details-panel não encontrado.");
        return;
    }

    renderOpenedItemPanel(item);

    panel.removeAttribute("hidden");
    panel.classList.add("is-open");
}


function closeItemDetails() {
    const panel = document.getElementById("item-details-panel");

    if (panel) {
        panel.classList.remove("is-open");
        panel.setAttribute("hidden", "");
        panel.innerHTML = "";
    }

    openedItemId = null;
    openedItemType = null;
}


/* =========================================================
   19. RENDERIZAÇÃO DO PAINEL
========================================================= */

function renderOpenedItemPanel(item) {
    const panel = document.getElementById("item-details-panel");

    if (!panel || !item) return;

    const data = getItemData();

    panel.innerHTML = renderItemPanel({
        type: openedItemType,
        item,
        data
    });

    initializeItemPanelEvents(panel, {
        onBack: closeItemDetails,

        onEdit: () => {
            alert("A edição deste cadastro ainda não está disponível.");
        },

        onDeactivate: deactivateOpenedItem,

        onDelete: deleteOpenedItem
    });
}


/* =========================================================
   20. ATUALIZAÇÃO DA PÁGINA
========================================================= */

function refreshItemPage() {
    const container = document.querySelector("#page-content");

    if (!container) return;

    container.innerHTML = renderInventoryItems();

    const groupFilter = document.getElementById(
        "filter-item-group"
    );

    const nameFilter = document.getElementById(
        "filter-item-name"
    );

    const idFilter = document.getElementById(
        "filter-item-id"
    );

    if (groupFilter) {
        groupFilter.value = currentItemFilters.groupId || "";
    }

    if (nameFilter) {
        nameFilter.value = currentItemFilters.name || "";
    }

    if (idFilter) {
        idFilter.value = currentItemFilters.id || "";
    }

    if (openedItemId && openedItemType) {
        const data = getItemData();

        let item = null;

        if (openedItemType === "primary") {
            item = data.primaryItems.find(
                entry => entry.id === openedItemId
            );

        } else if (openedItemType === "variable") {
            item = data.items.find(
                entry => entry.id === openedItemId
            );
        }

        if (item) {
            renderOpenedItemPanel(item);

            const panel = document.querySelector(
                "#item-details-panel"
            );

            if (panel) {
                panel.removeAttribute("hidden");
                panel.classList.add("is-open");
            }

        } else {
            closeItemDetails();
        }
    }
}


/* =========================================================
   21. DESATIVAR E REATIVAR
========================================================= */

function deactivateOpenedItem() {
    if (!openedItemId || !openedItemType) return;

    const data = getItemData();

    if (openedItemType === "primary") {
        const primary = data.primaryItems.find(
            item => item.id === openedItemId
        );

        if (!primary) return;

        const newStatus = primary.active === false;

        primary.active = newStatus;
        primary.updatedAt = new Date().toISOString();

        data.items.forEach(variable => {
            if (variable.primaryItemId === primary.id) {
                variable.active = newStatus;
                variable.updatedAt = new Date().toISOString();
            }
        });

    } else if (openedItemType === "variable") {
        const variable = data.items.find(
            item => item.id === openedItemId
        );

        if (!variable) return;

        variable.active = variable.active === false;
        variable.updatedAt = new Date().toISOString();
    }

    saveItemData(data);

    refreshItemPage();
}


/* =========================================================
   22. EXCLUSÃO SEGURA
========================================================= */

function deleteOpenedItem() {
    if (!openedItemId || !openedItemType) return;

    const data = getItemData();

    const idsToCheck = new Set();

    if (openedItemType === "primary") {
        const primary = data.primaryItems.find(
            item => item.id === openedItemId
        );

        if (!primary) return;

        const relatedItems = data.items.filter(
            item => item.primaryItemId === primary.id
        );

        idsToCheck.add(primary.id);

        relatedItems.forEach(item => {
            idsToCheck.add(item.id);
        });

    } else if (openedItemType === "variable") {
        idsToCheck.add(openedItemId);
    }

    const hasPhysicalUnits =
        data.physicalUnits.some(unit =>
            idsToCheck.has(unit.itemId) ||
            idsToCheck.has(unit.variableItemId)
        ) ||

        data.items.some(variable =>
            idsToCheck.has(variable.id) &&
            (
                Boolean(normalizePhysicalId(variable.physicalId)) ||

                (
                    Array.isArray(variable.units) &&
                    variable.units.some(unit =>
                        Boolean(normalizePhysicalId(unit.physicalId))
                    )
                )
            )
        );

    if (hasPhysicalUnits) {
        alert(
            "Este item possui unidades físicas vinculadas. " +
            "Não é possível excluí-lo."
        );

        return;
    }

    const hasHistory = Array.isArray(data.movements) &&
        data.movements.some(movement =>
            idsToCheck.has(movement.itemId) ||
            idsToCheck.has(movement.variableItemId) ||
            idsToCheck.has(movement.primaryItemId)
        );

    if (hasHistory) {
        alert(
            "Este item possui histórico de movimentações. " +
            "Não é possível excluí-lo."
        );

        return;
    }

    const confirmed = confirm(
        "Tem certeza de que deseja excluir este item? " +
        "Esta operação não poderá ser desfeita."
    );

    if (!confirmed) return;

    if (openedItemType === "primary") {
        data.items = data.items.filter(
            item => item.primaryItemId !== openedItemId
        );

        data.primaryItems = data.primaryItems.filter(
            item => item.id !== openedItemId
        );

    } else {
        data.items = data.items.filter(
            item => item.id !== openedItemId
        );
    }

    saveItemData(data);

    closeItemDetails();

    refreshItemPage();
}


/* =========================================================
   23. EVENTOS DE CLIQUE
========================================================= */

function handleInventoryItemClick(event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const toggleCreateMenu = target.closest(
        '[data-action="toggle-create-menu"]'
    );

    if (toggleCreateMenu) {
        isCreateMenuOpen = !isCreateMenuOpen;

        document.querySelector(".item-create-menu")
            ?.classList.toggle("is-open", isCreateMenuOpen);

        return;
    }

    const actionButton = target.closest("[data-action]");

    if (actionButton) {
        const action = actionButton.dataset.action;

        if (action === "open-group") {
            openItemModal("group");
            return;
        }

        if (action === "open-primary") {
            openItemModal("primary");
            return;
        }

        if (action === "open-variable") {
            openItemModal("variable");
            return;
        }

        if (action === "close-modal") {
            closeItemModals();
            return;
        }
    }

    const closePanelButton = target.closest(
        "[data-close-item-panel]"
    );

    if (closePanelButton) {
        closeItemDetails();
        return;
    }

    const deactivateButton = target.closest(
        "[data-deactivate-item]"
    );

    if (deactivateButton) {
        deactivateOpenedItem();
        return;
    }

    const deleteButton = target.closest(
        "[data-delete-item]"
    );

    if (deleteButton) {
        deleteOpenedItem();
        return;
    }

    const itemRow = target.closest("[data-item-open]");

    if (itemRow) {
        openItemDetails(
            itemRow.dataset.itemId,
            itemRow.dataset.itemType
        );

        return;
    }
}


/* =========================================================
   24. EVENTOS DE ENVIO
========================================================= */

function handleInventoryItemSubmit(event) {
    const form = event.target;

    if (!(form instanceof HTMLFormElement)) return;

    if (!form.matches("[data-form]")) return;

    event.preventDefault();

    const formType = form.dataset.form;

    if (formType === "group") {
        createItemGroup(form);
        return;
    }

    if (formType === "primary") {
        createPrimaryItem(form);
        return;
    }

    if (formType === "variable") {
        createVariableItem(form);
        return;
    }
}


/* =========================================================
   25. EVENTOS DE DIGITAÇÃO
========================================================= */

function handleInventoryItemInput(event) {
    const target = event.target;

    if (!(target instanceof HTMLInputElement)) return;

    if (target.id === "filter-item-name") {
        currentItemFilters.name = target.value;

        applyItemFilters();
        return;
    }

    if (target.id === "filter-item-id") {
        currentItemFilters.id = target.value;

        applyItemFilters();
        return;
    }

    if (target.id === "variable-physical-id") {
        const cursorPosition = target.selectionStart;

        target.value = target.value.toUpperCase();

        if (cursorPosition !== null) {
            target.setSelectionRange(
                cursorPosition,
                cursorPosition
            );
        }
    }
}


/* =========================================================
   26. EVENTOS DE ALTERAÇÃO E INICIALIZAÇÃO
========================================================= */

function handleInventoryItemChange(event) {
    const target = event.target;

    if (!(target instanceof HTMLElement)) return;

    if (target.id === "filter-item-group") {
        currentItemFilters.groupId = target.value;

        applyItemFilters();
        return;
    }

    if (target.id === "primary-identification-mode") {
        updatePrimaryControlFields();
        return;
    }

    if (target.id === "variable-primary") {
        updateVariableForm();
        return;
    }

    if (target.matches("[data-system-field-select]")) {
        toggleSystemField(
            target.value,
            target.checked
        );

        return;
    }

    if (target.matches("[data-system-field-required]")) {
        updateSystemFieldRequired(
            target.value,
            target.checked
        );

        return;
    }
}


/* =========================================================
   27. INICIALIZAÇÃO DOS EVENTOS
========================================================= */

function initializeItemEvents() {
    document.addEventListener(
        "click",
        handleInventoryItemClick
    );

    document.addEventListener(
        "submit",
        handleInventoryItemSubmit
    );

    document.addEventListener(
        "input",
        handleInventoryItemInput
    );

    document.addEventListener(
        "change",
        handleInventoryItemChange
    );
}


/* =========================================================
   INICIALIZAÇÃO
========================================================= */

initializeItemEvents();
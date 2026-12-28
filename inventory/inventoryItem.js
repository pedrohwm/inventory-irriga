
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
let openedItem = null;
let currentItemFilters = {
    groupId: "",
    name: "",
    id: ""
};


/* =========================================================
   1. ESTRUTURA DOS DADOS
========================================================= */

function emptyItemData() {
    return {
        groups: [],
        primaryItems: [],
        items: [],
        physicalUnits: []
    };
}


/* =========================================================
   2. ARMAZENAMENTO
========================================================= */

function getItemData() {

    try {

        const saved = localStorage.getItem(ITEM_STORAGE_KEY);

        if (!saved) return emptyItemData();

        const data = JSON.parse(saved);

        return {

            groups: Array.isArray(data.groups)
                ? data.groups
                : [],

            primaryItems: Array.isArray(data.primaryItems)
                ? data.primaryItems.map(item => ({
                    ...item,
                    controlType: item.controlType || "quantity",
                    identification: item.identification || "none",
                    unit: item.unit || "UN",
                    schemaVersion: item.schemaVersion || 1,
                    technicalFields: Array.isArray(item.technicalFields)
                        ? item.technicalFields
                        : [],
                    active: item.active !== false
                }))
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
   3. CONSULTAS INTERNAS
========================================================= */

function getGroupById(data, groupId) {

    return data.groups.find(
        group => group.id === groupId
    );
}


function getPrimaryById(data, primaryId) {

    return data.primaryItems.find(
        item => item.id === primaryId
    );
}


function getPrimaryGroupName(data, primary) {

    const group = getGroupById(data, primary.groupId);

    return group ? group.name : "Grupo não definido";
}


/* =========================================================
   4. IDENTIFICAÇÃO FÍSICA
========================================================= */

function getItemIdentification(data, item) {

    const ids = [];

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

    // Compatibilidade com registros anteriores.

    if (Array.isArray(item.units)) {

        item.units.forEach(unit => {

            if (unit.physicalId) {
                ids.push(unit.physicalId);
            }
        });
    }

    return [...new Set(ids)].join(", ");
}


/* =========================================================
   5. FILTROS
========================================================= */

function getFilteredData(data, filters = {}) {

    const groupFilter = filters.groupId || "";

    const nameFilter = String(filters.name || "")
        .trim()
        .toLowerCase();

    const idFilter = String(filters.id || "")
        .trim()
        .toLowerCase();


    const primaryItems = data.primaryItems.filter(primary => {

        const groupMatches = !groupFilter ||
            primary.groupId === groupFilter;

        const nameMatches = !nameFilter ||
            String(primary.name || "").toLowerCase().includes(nameFilter);

        return groupMatches && nameMatches;
    });


    const items = data.items.filter(item => {

        const primary = getPrimaryById(data, item.primaryItemId);

        const groupMatches = !groupFilter ||
            primary.groupId === groupFilter;

        const nameMatches = !nameFilter ||
            String(item.name || "").toLowerCase().includes(nameFilter);

        const idMatches = !idFilter ||
            getItemIdentification(data, item)
                .toLowerCase()
                .includes(idFilter);

        return groupMatches && nameMatches && idMatches;
    });


    // O filtro de ID pesquisa somente identificadores físicos.
    // Não pesquisa UUID interno.

    const filteredPrimaryItems = primaryItems.filter(() => {
        return !idFilter;
    });


    return {
        primaryItems: filteredPrimaryItems,
        items
    };
}


/* =========================================================
   6. FORMATAÇÃO DA LISTA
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
    active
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



/* =========================================================
   7. LISTAGEM PLANA
========================================================= */

function renderItemList(data, filters = {}) {

    const filtered = getFilteredData(data, filters);

    const rows = [];


    // Itens primários.

    filtered.primaryItems.forEach(primary => {

        rows.push({
            type: "variable",
            id: item.id,
            name: item.name,
            primaryName: primary.name,
            groupName: getPrimaryGroupName(data, primary),
            date: item.createdAt,
            physicalId: getItemIdentification(data, item),
            active: item.active
        });
    });


    // Itens variáveis.

    filtered.items.forEach(item => {

        const primary = getPrimaryById(data, item.primaryItemId);

        if (!primary) return;

        rows.push({

            type: "variable",

            name: item.name,

            primaryName: primary.name,

            groupName: getPrimaryGroupName(data, primary),

            date: item.createdAt,

            physicalId: getItemIdentification(data, item)

        });
    });


    // Ordenação alfabética.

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

                <p>
                    Verifique os filtros ou cadastre um novo item.
                </p>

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

                    ${rows.map(row =>
        renderItemTableRow(row)
    ).join("")}

                </tbody>

            </table>

        </div>
    `;
}


/* =========================================================
   8. FILTRO DE GRUPOS
========================================================= */

function renderGroupFilter(data) {

    const activeGroups = data.groups.filter(
        group => group.active !== false
    );

    return `

        <option value="">Todos os grupos</option>

        ${activeGroups.map(group => `

            <option value="${escapeItemHTML(group.id)}">
                ${escapeItemHTML(group.name)}
            </option>

        `).join("")}

    `;
}


/* =========================================================
   9. MODAL: GRUPO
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
   10. BIBLIOTECA CENTRAL DE PARÂMETROS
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

                    <strong>
                        ${escapeItemHTML(group.label)}
                    </strong>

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

    }).join("");


    if (!container.innerHTML.trim()) {

        container.innerHTML = `

            <div class="item-form-hint">
                Nenhum parâmetro disponível para este módulo.
            </div>

        `;
    }
}


/* =========================================================
   11. SELEÇÃO DE PARÂMETROS
========================================================= */

function toggleSystemField(fieldId, checked) {

    if (checked) {

        const field = getSystemFieldsByModule("inventory")
            .find(item => item.id === fieldId);

        if (!field) return;


        const alreadySelected = pendingTechnicalFields.some(
            item => item.systemFieldId === fieldId
        );

        if (alreadySelected) return;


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

    if (!field) return;

    field.required = required;
}


/* =========================================================
   12. MODAL: ITEM PRIMÁRIO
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

                        <label for="primary-group">
                            Grupo
                        </label>

                        <select
                            id="primary-group"
                            name="groupId"
                            required>

                            <option value="">
                                Selecione um grupo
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


                    <div class="item-form-field">

                        <label for="primary-name">
                            Nome do item primário
                        </label>

                        <input
                            id="primary-name"
                            name="name"
                            type="text"
                            required
                            placeholder="Ex.: Bateria">

                    </div>


                    <div class="item-form-field">

                        <label for="primary-control-type">
                            Tipo de controle
                        </label>

                        <select
                            id="primary-control-type"
                            name="controlType"
                            required>

                            <option value="quantity">
                                Quantitativo
                            </option>

                            <option value="individual">
                                Individualizado
                            </option>

                        </select>

                        <small>
                            Define como o item será controlado no estoque.
                        </small>

                    </div>


                    <div class="item-form-field" data-unit-field>

                        <label for="primary-unit">
                            Unidade de medida
                        </label>

                        <select
                            id="primary-unit"
                            name="unit">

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

                            <option value="none">
                                Não utiliza ID físico
                            </option>

                            <option value="optional">
                                ID físico opcional
                            </option>

                            <option value="required">
                                ID físico obrigatório
                            </option>

                        </select>

                        <small>
                            Essa regra será aplicada quando uma unidade
                            física for identificada. Não cria entrada no estoque.
                        </small>

                    </div>


                    <!-- BIBLIOTECA DE PARÂMETROS -->

                    <div class="item-technical-section">

                        <div class="item-technical-heading">

                            <div>

                                <strong>
                                    Parâmetros técnicos
                                </strong>

                                <small>
                                    Selecione os parâmetros disponíveis
                                    na biblioteca do sistema que serão
                                    utilizados neste item primário.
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

                        <label for="primary-description">
                            Descrição
                        </label>

                        <textarea
                            id="primary-description"
                            name="description"
                            rows="3"
                            placeholder="Descreva as características do item.">
                        </textarea>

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
   13. MODAL: ITEM VARIÁVEL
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

                        <label for="variable-primary">
                            Item primário
                        </label>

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

                        <label for="variable-name">
                            Nome do item
                        </label>

                        <input
                            id="variable-name"
                            name="name"
                            type="text"
                            required
                            placeholder="Ex.: Bateria 1850 mAh">

                    </div>


                    <div class="item-form-field">

                        <label>
                            Tipo de controle
                        </label>

                        <div
                            class="item-form-hint"
                            data-variable-control-info>

                            Selecione um item primário para visualizar
                            o tipo de controle definido.

                        </div>

                    </div>


                    <div class="item-form-field">

                        <label>
                            Parâmetros técnicos
                        </label>

                        <div id="variable-technical-fields">

                            <div class="item-form-hint">
                                Selecione um item primário para visualizar
                                seus parâmetros.
                            </div>

                        </div>

                    </div>


                    <div class="item-form-field">

                        <label>
                            Estoque
                        </label>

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
   14. TELA PRINCIPAL
========================================================= */

export function renderInventoryItems() {

    const data = getItemData();

    const totalRecords =

        data.primaryItems.filter(
            item => item.active !== false
        ).length +

        data.items.filter(
            item => item.active !== false
        ).length;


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
                            ${data.primaryItems.some(item => item.active !== false)
            ? ""
            : "disabled"}>

                            <span class="item-type-marker item-type-variable">
                                V
                            </span>

                            Item

                        </button>


                    </div>

                </div>

            </div>


            <!-- FILTROS -->

            <section class="item-search-section">


                <div class="item-search-field">

                    <label for="filter-item-group">
                        Grupo
                    </label>

                    <select id="filter-item-group">
                        ${renderGroupFilter(data)}
                    </select>

                </div>


                <div class="item-search-field">

                    <label for="filter-item-name">
                        Nome
                    </label>

                    <input
                        id="filter-item-name"
                        type="text"
                        placeholder="Buscar pelo nome">

                </div>


                <div class="item-search-field">

                    <label for="filter-item-id">
                        ID
                    </label>

                    <input
                        id="filter-item-id"
                        type="text"
                        placeholder="Buscar pelo ID físico">

                </div>


            </section>


            <!-- LISTA -->

            <section class="item-groups-section">


                <div class="item-section-heading">

                    <div>

                        <h3>Itens cadastrados</h3>

                        <p>
                            Lista de itens primários e variáveis.
                        </p>

                    </div>


                    <span class="item-group-count">
                        ${totalRecords} registros
                    </span>

                </div>


                <div id="item-list">
                    ${renderItemList(data)}
                </div>


            </section>

        </div>


        ${renderGroupModal(data)}

        ${renderPrimaryModal(data)}

        ${renderVariableModal(data)}

    `;
}


/* =========================================================
   15. CRIAÇÃO DE GRUPOS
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


    if (!name) return;


    const duplicate = data.groups.some(group =>

        String(group.name || "").toLowerCase() === name.toLowerCase() &&

        (group.parentId || "") === parentId

    );


    if (duplicate) {

        alert(
            "Já existe um grupo com esse nome nessa organização."
        );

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

    refreshItemPage();
}


/* =========================================================
   16. CRIAÇÃO DE ITEM PRIMÁRIO
========================================================= */

function createPrimaryItem(form) {

    const data = getItemData();

    const formData = new FormData(form);


    const groupId = String(
        formData.get("groupId") || ""
    );

    const name = String(
        formData.get("name") || ""
    ).trim();

    const controlType = String(
        formData.get("controlType") || "quantity"
    );

    const identification = String(
        formData.get("identification") || "none"
    );

    const unit = String(
        formData.get("unit") || "UN"
    );

    const description = String(
        formData.get("description") || ""
    ).trim();


    if (!groupId || !name) {

        alert(
            "Preencha o grupo e o nome do item primário."
        );

        return;
    }


    if (!getGroupById(data, groupId)) {

        alert("O grupo selecionado não foi encontrado.");

        return;
    }


    const duplicate = data.primaryItems.some(item =>

        item.groupId === groupId &&

        String(item.name || "").toLowerCase() === name.toLowerCase()

    );


    if (duplicate) {

        alert(
            "Já existe um item primário com esse nome nesse grupo."
        );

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

        controlType,

        identification,

        unit: controlType === "quantity" ? unit : "UN",

        description,

        schemaVersion: 1,

        technicalFields,

        active: true,

        createdAt: now,

        updatedAt: now

    });


    saveItemData(data);

    pendingTechnicalFields = [];

    refreshItemPage();
}


/* =========================================================
   17. CRIAÇÃO DE ITEM VARIÁVEL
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


    const primary = getPrimaryById(data, primaryItemId);


    if (!primary || !name) {

        alert(
            "Selecione um item primário e informe o nome do item."
        );

        return;
    }


    const duplicate = data.items.some(item =>

        item.primaryItemId === primaryItemId &&

        String(item.name || "").toLowerCase() === name.toLowerCase()

    );


    if (duplicate) {

        alert(
            "Já existe uma variável com esse nome para o item primário."
        );

        return;
    }


    const now = new Date().toISOString();


    const technicalFields = primary.technicalFields || [];

    const attributes = {};


    technicalFields.forEach(field => {

        const value = formData.get(`attribute_${field.id}`);

        attributes[field.id] = value === null
            ? ""
            : value;

    });


    // Confere os parâmetros obrigatórios.

    const missingRequired = technicalFields.filter(field => {

        if (!field.required) return false;

        const value = attributes[field.id];

        return value === "" || value === null || value === undefined;

    });


    if (missingRequired.length) {

        alert(
            "Preencha os parâmetros obrigatórios: " +
            missingRequired.map(field => field.label).join(", ")
        );

        return;
    }


    data.items.push({

        id: createInternalId(),

        primaryItemId,

        name,

        attributes,

        schemaVersion: primary.schemaVersion || 1,

        schemaSnapshot: {

            controlType: primary.controlType,

            identification: primary.identification,

            unit: primary.unit,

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

    });


    /*
     * O cadastro de uma variável não cria saldo,
     * quantidade ou unidade física no estoque.
     *
     * Toda entrada, saída e transferência será
     * registrada exclusivamente em Movimentação.
     */


    saveItemData(data);

    refreshItemPage();
}


/* =========================================================
   18. APLICAÇÃO DOS FILTROS
========================================================= */


function applyItemFilters() {

    const data = getItemData();

    const filters = {
        groupId: document.getElementById("filter-item-group")?.value || "",
        name: document.getElementById("filter-item-name")?.value || "",
        id: document.getElementById("filter-item-id")?.value || ""
    };

    const list = document.getElementById("item-list");

    if (!list) return;

    list.innerHTML = renderItemList(data, filters);

}



/* =========================================================
   19. ATUALIZAÇÃO DO FORMULÁRIO DE VARIÁVEL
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


    if (!info || !fieldsContainer) return;


    const primary = getPrimaryById(data, primaryId);


    if (!primary) {

        info.textContent =
            "Selecione um item primário para visualizar o tipo de controle.";


        fieldsContainer.innerHTML = `

            <div class="item-form-hint">
                Selecione um item primário para visualizar seus parâmetros.
            </div>

        `;

        return;
    }


    const controlText = primary.controlType === "individual"

        ? "Individualizado — cada unidade física poderá ter sua própria identificação."

        : `Quantitativo — unidade de medida: ${primary.unit}.`;


    const identificationText = primary.identification === "required"

        ? " A identificação física será obrigatória."

        : primary.identification === "optional"

            ? " A identificação física será opcional."

            : " Não utiliza ID físico.";


    info.textContent = controlText + identificationText;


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


        /* LISTA */

        if (type === "LIST") {

            input = `

                <select
                    name="${escapeItemHTML(fieldId)}"
                    ${required}>

                    <option value="">
                        Selecione
                    </option>

                    ${(field.options || []).map(option => `

                        <option value="${escapeItemHTML(option)}">
                            ${escapeItemHTML(option)}
                        </option>

                    `).join("")}

                </select>

            `;
        }


        /* BOOLEAN */

        else if (type === "BOOLEAN") {

            input = `

                <select
                    name="${escapeItemHTML(fieldId)}"
                    ${required}>

                    <option value="">
                        Selecione
                    </option>

                    <option value="true">
                        Sim
                    </option>

                    <option value="false">
                        Não
                    </option>

                </select>

            `;
        }


        /* REFERENCE */

        else if (type === "REFERENCE") {

            input = `

                <select
                    name="${escapeItemHTML(fieldId)}"
                    disabled>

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
        }


        /* OUTROS TIPOS */

        else {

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
                : ""
            }

                    ${field.required
                ? '<span class="item-required-mark">*</span>'
                : ""
            }

                </label>


                ${input}


                <small>

                    ${escapeItemHTML(
                getSystemFieldTypeLabel(type)
            )}

                    · ${field.required ? "Obrigatório" : "Opcional"}

                </small>


            </div>

        `;

    }).join("");
}


/* =========================================================
   20. ATUALIZAÇÃO DO FORMULÁRIO PRIMÁRIO
========================================================= */

function updatePrimaryControlFields() {

    const controlType = document.getElementById(
        "primary-control-type"
    )?.value;


    const unitField = document.querySelector(
        "[data-unit-field]"
    );


    if (unitField) {

        unitField.hidden = controlType !== "quantity";

    }
}


/* =========================================================
   21. CONTROLE DOS MODAIS
========================================================= */

function openItemModal(name) {

    const modal = document.querySelector(
        `[data-modal="${name}"]`
    );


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


    if (name === "primary") {

        updatePrimaryControlFields();

    }
}


function closeItemModals() {

    document.querySelectorAll("[data-modal]").forEach(modal => {

        modal.setAttribute("hidden", "");

    });

}



function openItemDetails(type, id) {
    const data = getItemData();

    const collection = type === "primary"
        ? data.primaryItems
        : data.items;

    const item = collection.find(record => record.id === id);

    if (!item) {
        alert("Não foi possível encontrar este cadastro.");
        return;
    }

    openedItem = { type, id };

    refreshItemPage();
}


function closeItemDetails() {
    openedItem = null;
    refreshItemPage();
}


function renderOpenedItemPanel() {
    if (!openedItem) return null;

    const data = getItemData();

    const collection = openedItem.type === "primary"
        ? data.primaryItems
        : data.items;

    const item = collection.find(
        record => record.id === openedItem.id
    );

    if (!item) {
        openedItem = null;
        return null;
    }

    return renderItemPanel({
        type: openedItem.type,
        item,
        data
    });
}


/* =========================================================
   22. ATUALIZAÇÃO DA PÁGINA
========================================================= */


function refreshItemPage() {
    const pageContent = document.getElementById("page-content");

    if (!pageContent) return;

    if (openedItem) {
        const panel = renderOpenedItemPanel();

        if (panel) {
            pageContent.innerHTML = panel;

            initializeItemPanelEvents(pageContent, {
                onBack: closeItemDetails,
                onDeactivate: deactivateOpenedItem,
                onDelete: deleteOpenedItem,
                onEdit: () => {
                    alert("A edição será integrada na próxima etapa.");
                }
            });

            return;
        }
    }

    pageContent.innerHTML = renderInventoryItems();

    applyItemFilters();
}


function deactivateOpenedItem() {
    if (!openedItem) return;

    const data = getItemData();

    const isPrimary = openedItem.type === "primary";

    const item = isPrimary
        ? getPrimaryById(data, openedItem.id)
        : data.items.find(record => record.id === openedItem.id);

    if (!item) return;

    const confirmed = confirm(
        isPrimary
            ? "Deseja desativar este item primário e todas as suas variáveis?"
            : "Deseja desativar este item variável?"
    );

    if (!confirmed) return;

    item.active = false;
    item.updatedAt = new Date().toISOString();

    if (isPrimary) {
        data.items.forEach(variable => {
            if (variable.primaryItemId === item.id) {
                variable.active = false;
                variable.updatedAt = new Date().toISOString();
            }
        });
    }

    saveItemData(data);
    refreshItemPage();
}


function deleteOpenedItem() {
    if (!openedItem) return;

    const data = getItemData();

    const isPrimary = openedItem.type === "primary";
    const itemId = openedItem.id;

    const item = isPrimary
        ? getPrimaryById(data, itemId)
        : data.items.find(record => record.id === itemId);

    if (!item) return;

    const confirmed = confirm(
        isPrimary
            ? "Excluir este item primário também excluirá todas as suas variáveis. Essa ação não poderá ser desfeita. Deseja continuar?"
            : "Deseja excluir este item variável? Essa ação não poderá ser desfeita."
    );

    if (!confirmed) return;

    if (isPrimary) {
        const variableIds = new Set(
            data.items
                .filter(variable => variable.primaryItemId === itemId)
                .map(variable => variable.id)
        );

        data.primaryItems = data.primaryItems.filter(
            primary => primary.id !== itemId
        );

        data.items = data.items.filter(
            variable => variable.primaryItemId !== itemId
        );

        data.physicalUnits = data.physicalUnits.filter(unit =>
            unit.itemId !== itemId &&
            unit.variableItemId !== itemId &&
            !variableIds.has(unit.itemId) &&
            !variableIds.has(unit.variableItemId)
        );

    } else {
        data.items = data.items.filter(
            variable => variable.id !== itemId
        );

        data.physicalUnits = data.physicalUnits.filter(unit =>
            unit.itemId !== itemId &&
            unit.variableItemId !== itemId
        );
    }

    saveItemData(data);

    openedItem = null;

    refreshItemPage();
}



/* =========================================================
   23. EVENTOS DE CLIQUE
========================================================= */

function handleInventoryItemClick(event) {

    if (!(event.target instanceof Element)) return;


    const actionElement = event.target.closest("[data-action]");


    if (actionElement) {

        const action = actionElement.dataset.action;


        const itemRow = event.target.closest("[data-item-open]");

        if (itemRow) {
            openItemDetails(
                itemRow.dataset.itemType,
                itemRow.dataset.itemId
            );

            return;
        }


        // Abrir ou fechar menu Criar.

        if (action === "toggle-create-menu") {

            isCreateMenuOpen = !isCreateMenuOpen;

            document.querySelector(".item-create-menu")
                ?.classList.toggle("is-open", isCreateMenuOpen);

        }


        // Modal Grupo.

        if (action === "open-group") {

            openItemModal("group");

        }


        // Modal Item primário.

        if (action === "open-primary") {

            openItemModal("primary");

        }


        // Modal Item variável.

        if (action === "open-variable") {

            if (actionElement.disabled) return;

            openItemModal("variable");

        }


        // Fechar modal.

        if (action === "close-modal") {

            closeItemModals();

        }

    }


    // Fechar ao clicar no fundo do modal.

    if (event.target.matches(".item-modal-backdrop")) {

        closeItemModals();

    }

}


/* =========================================================
   24. EVENTOS DE ENVIO
========================================================= */

function handleInventoryItemSubmit(event) {

    if (!(event.target instanceof HTMLFormElement)) return;


    const form = event.target.closest("form[data-form]");


    if (!form) return;


    event.preventDefault();


    const type = form.dataset.form;


    if (type === "group") {

        createItemGroup(form);

    }


    if (type === "primary") {

        createPrimaryItem(form);

    }


    if (type === "variable") {

        createVariableItem(form);

    }

}


/* =========================================================
   25. EVENTOS DE DIGITAÇÃO
========================================================= */

function handleInventoryItemInput(event) {

    if (!(event.target instanceof Element)) return;


    if (

        event.target.id === "filter-item-name" ||

        event.target.id === "filter-item-id"

    ) {

        applyItemFilters();

    }

}


/* =========================================================
   26. EVENTOS DE ALTERAÇÃO
========================================================= */

function handleInventoryItemChange(event) {

    if (!(event.target instanceof Element)) return;


    // Seleção de parâmetros da biblioteca.

    if (event.target.matches("[data-system-field-select]")) {

        toggleSystemField(

            event.target.value,

            event.target.checked

        );

    }


    // Definir parâmetro como obrigatório.

    if (event.target.matches("[data-system-field-required]")) {

        updateSystemFieldRequired(

            event.target.value,

            event.target.checked

        );

    }


    // Atualizar filtro de grupo.

    if (event.target.id === "filter-item-group") {

        applyItemFilters();

    }


    // Atualizar formulário da variável.

    if (event.target.id === "variable-primary") {

        updateVariableForm();

    }


    // Atualizar controle do item primário.

    if (event.target.id === "primary-control-type") {

        updatePrimaryControlFields();

    }

}


/* =========================================================
   27. INICIALIZAÇÃO DOS EVENTOS
========================================================= */

function initializeItemEvents() {

    document.removeEventListener(
        "click",
        handleInventoryItemClick
    );

    document.removeEventListener(
        "submit",
        handleInventoryItemSubmit
    );

    document.removeEventListener(
        "input",
        handleInventoryItemInput
    );

    document.removeEventListener(
        "change",
        handleInventoryItemChange
    );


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


initializeItemEvents();

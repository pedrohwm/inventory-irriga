/* =========================================================
   1. CONFIGURAÇÕES
========================================================= */

const ITEM_STORAGE_KEY = "irriga_inventory_items_v1";

let activeTab = "information";


/* =========================================================
   2. FUNÇÕES AUXILIARES
========================================================= */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


function formatDate(value) {
    if (!value) return "Não informado";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return escapeHTML(value);
    }

    return date.toLocaleDateString("pt-BR");
}


function isItemInactive(item) {
    return item?.active === false ||
        item?.status === "inactive";
}


function getStatus(item) {
    return isItemInactive(item)
        ? "Desativado"
        : "Ativo";
}


function getGroupName(data, groupId) {
    return data.groups?.find(
        group => group.id === groupId
    )?.name || "Não informado";
}


function getPrimaryName(data, primaryId) {
    return data.primaryItems?.find(
        item => item.id === primaryId
    )?.name || "Não informado";
}

/* =========================================================
   COMPONENTES
========================================================= */

function getPrimaryComponents(data, primary) {
    if (!primary) return [];

    const componentIds = Array.isArray(primary.componentIds)
        ? primary.componentIds
        : [];

    return componentIds
        .map(id => data.primaryItems?.find(
            item => item.id === id
        ))
        .filter(Boolean);
}


function renderComponentTree(data, primary, visited = new Set()) {
    if (!primary) return "";

    if (visited.has(primary.id)) return "";

    const currentVisited = new Set(visited);
    currentVisited.add(primary.id);

    const components = getPrimaryComponents(data, primary);

    if (!components.length) return "";

    return `
        <div class="item-panel-component-list">

            ${components.map(component => `
                <div class="item-panel-component-item">

                    <div class="item-panel-component-row">

                        <span class="item-panel-component-marker">
                            C
                        </span>

                        <strong>
                            ${escapeHTML(component.name)}
                        </strong>

                        ${isItemInactive(component)
            ? '<span class="item-panel-component-inactive">Desativado</span>'
            : ""}
                    </div>

                    ${renderComponentTree(
                data,
                component,
                currentVisited
            )}

                </div>
            `).join("")}

        </div>
    `;
}


function renderComponents(item, data, type) {
    if (type !== "primary") return "";

    const components = getPrimaryComponents(data, item);

    return `
        <section class="item-panel-section">

            <div class="item-panel-section-heading">
                <div>
                    <h2>Componentes</h2>
                    <p>
                        Estrutura de componentes deste item primário.
                    </p>
                </div>
            </div>

            ${components.length
            ? renderComponentTree(data, item)
            : `
                    <div class="item-panel-empty">
                        Nenhum componente associado a este item.
                    </div>
                `}

        </section>
    `;
}


function getVariablePrimaryId(item) {
    return item.primaryId || item.primaryItemId || null;
}


function getFieldValue(item, field) {
    const attributes = item.attributes || {};

    const value =
        attributes[field.id] ??
        attributes[field.systemFieldId];

    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return "Não informado";
    }

    if (typeof value === "boolean") {
        return value ? "Sim" : "Não";
    }

    return value;
}


/* =========================================================
   3. STATUS
========================================================= */

function renderStatus(item) {
    const inactive = isItemInactive(item);

    return `
        <span class="item-panel-status ${inactive ? "inactive" : "active"}">
            ${inactive ? "Desativado" : "Ativo"}
        </span>
    `;
}


/* =========================================================
   4. CABEÇALHO
========================================================= */

function renderHeader(item, type, isComponent = false) {
    const isPrimary = type === "primary";
    const inactive = isItemInactive(item);

    return `
        <header class="item-panel-header ${inactive ? "is-inactive" : ""}">

            <div class="item-panel-heading">

                <button
                    class="item-panel-back"
                    type="button"
                    data-panel-action="back"
                >
                    <span>←</span>
                    Voltar para itens
                </button>

                <div class="item-panel-title-area">

                    <div>
                        <span class="item-panel-eyebrow">
                            ESTOQUE / ITENS /
                            ${isPrimary ? "ITEM PRIMÁRIO" : "ITEM VARIÁVEL"}
                        </span>

                        <div class="item-panel-title-line">
                            <h1>
                                ${escapeHTML(item.name || "Item sem nome")}
                            </h1>

                            ${isComponent
            ? '<span class="item-panel-component-marker">C</span>'
            : ""}
                        </div>

                        <p>
                            ${isPrimary
            ? "Cadastro de item primário"
            : "Cadastro de item variável"}
                        </p>
                    </div>

                    ${renderStatus(item)}

                </div>

            </div>

            <div class="item-panel-actions">

                <button
                    type="button"
                    class="item-panel-button"
                    data-panel-action="edit"
                >
                    Editar
                </button>

                <button
                    type="button"
                    class="item-panel-button"
                    data-panel-action="deactivate"
                >
                    ${inactive ? "Reativar" : "Desativar"}
                </button>

                <button
                    type="button"
                    class="item-panel-button danger"
                    data-panel-action="delete"
                >
                    Excluir
                </button>

            </div>

        </header>
    `;
}


/* =========================================================
   5. IDENTIFICAÇÃO
========================================================= */

function renderIdentification(item, data, type) {
    const isPrimary = type === "primary";

    const fields = [
        ["Nome", item.name],
        ["Grupo", getGroupName(data, item.groupId)],

        ...(!isPrimary
            ? [[
                "Item primário",
                getPrimaryName(
                    data,
                    getVariablePrimaryId(item)
                )
            ]]
            : []),

        ["Data de cadastro", formatDate(item.createdAt)],

        ...(isPrimary
            ? [
                ["Tipo de controle", item.controlType],
                ["Unidade", item.unit]
            ]
            : [])
    ];

    return `
        <section class="item-panel-section">

            <div class="item-panel-section-heading">
                <div>
                    <h2>Identificação</h2>
                    <p>Informações principais do cadastro.</p>
                </div>
            </div>

            <div class="item-panel-info-grid">

                ${fields.map(([label, value]) => `
                    <div class="item-panel-info-field">

                        <span>${escapeHTML(label)}</span>

                        <strong>
                            ${escapeHTML(value || "Não informado")}
                        </strong>

                    </div>
                `).join("")}

                ${!isPrimary && item.physicalId
            ? `
                        <div class="item-panel-info-field">
                            <span>ID físico</span>
                            <strong>
                                ${escapeHTML(item.physicalId)}
                            </strong>
                        </div>
                    `
            : ""}

            </div>

        </section>
    `;
}


/* =========================================================
   6. CARACTERÍSTICAS TÉCNICAS
========================================================= */

function renderCharacteristics(item, type, primary) {
    const fields = type === "primary"
        ? (item.technicalFields || [])
        : (primary?.technicalFields || []);

    if (!fields.length) {
        return `
            <section class="item-panel-section">

                <div class="item-panel-section-heading">
                    <div>
                        <h2>Características técnicas</h2>
                        <p>
                            Características configuradas para este cadastro.
                        </p>
                    </div>
                </div>

                <div class="item-panel-empty">
                    Nenhuma característica técnica cadastrada.
                </div>

            </section>
        `;
    }

    return `
        <section class="item-panel-section">

            <div class="item-panel-section-heading">
                <div>
                    <h2>Características técnicas</h2>

                    <p>
                        ${type === "primary"
            ? "Campos técnicos definidos para este item primário."
            : "Informações preenchidas conforme o item primário."}
                    </p>
                </div>
            </div>

            <div class="item-panel-info-grid">

                ${fields.map(field => {
                const value = type === "primary"
                    ? (
                        field.labelSnapshot ||
                        field.name ||
                        field.label
                    )
                    : getFieldValue(item, field);

                return `
                        <div class="item-panel-info-field">

                            <span>
                                ${escapeHTML(
                    field.labelSnapshot ||
                    field.name ||
                    field.label
                )}
                            </span>

                            <strong>
                                ${escapeHTML(value || "Não informado")}

                                ${field.unit
                        ? `
                                        <small>
                                            ${escapeHTML(field.unit)}
                                        </small>
                                    `
                        : ""}
                            </strong>

                        </div>
                    `;
            }).join("")}

            </div>

        </section>
    `;
}


/* =========================================================
   7. LINK
========================================================= */

function renderLink(item) {
    const link = item.link || item.url || "";

    return `
        <section class="item-panel-section">

            <div class="item-panel-section-heading">
                <div>
                    <h2>Link</h2>
                    <p>
                        Documentação, referência ou página externa.
                    </p>
                </div>
            </div>

            ${link
            ? `
                    <a
                        class="item-panel-link"
                        href="${escapeHTML(link)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        ${escapeHTML(link)}
                    </a>
                `
            : `
                    <div class="item-panel-empty">
                        Nenhum link cadastrado.
                    </div>
                `}

        </section>
    `;
}


/* =========================================================
   8. HISTÓRICO
========================================================= */

function renderHistory(item) {
    const history = Array.isArray(item.history)
        ? [...item.history].reverse()
        : [];

    return `
        <section class="item-panel-section">

            <div class="item-panel-section-heading">
                <div>
                    <h2>Histórico</h2>
                    <p>
                        Registro de alterações deste cadastro.
                    </p>
                </div>
            </div>

            ${history.length
            ? `
                    <div class="item-panel-history">

                        ${history.map(entry => `
                            <div class="item-panel-history-entry">

                                <span class="item-panel-history-dot"></span>

                                <div>
                                    <strong>
                                        ${escapeHTML(
                entry.description ||
                entry.action ||
                "Alteração registrada"
            )}
                                    </strong>

                                    <span>
                                        ${formatDate(
                entry.date || entry.createdAt
            )}
                                    </span>
                                </div>

                            </div>
                        `).join("")}

                    </div>
                `
            : `
                    <div class="item-panel-empty">
                        Nenhum registro de histórico disponível.
                    </div>
                `}

        </section>
    `;
}


/* =========================================================
   9. ABA INFORMAÇÕES
========================================================= */

function renderInformationTab(item, data, type, primary) {
    return `
        <div
            class="item-panel-tab-content active"
            data-panel-tab-content="information"
        >

            ${renderIdentification(item, data, type)}

            ${renderCharacteristics(item, type, primary)}

            ${renderComponents(item, data, type)}

            ${renderLink(item)}

            ${renderHistory(item)}

        </div>
    `;
}


/* =========================================================
   10. ABA LOCALIZAÇÃO
========================================================= */

function renderLocationsTab(item) {
    const locations = Array.isArray(item.locations)
        ? item.locations
        : [];

    return `
        <div
            class="item-panel-tab-content"
            data-panel-tab-content="locations"
        >

            <section class="item-panel-section">

                <div class="item-panel-section-heading">
                    <div>
                        <h2>Localização</h2>
                        <p>
                            Distribuição do item nos armazéns.
                        </p>
                    </div>
                </div>

                ${locations.length
            ? `
                        <div class="item-panel-table-wrapper">

                            <table class="item-panel-table">

                                <thead>
                                    <tr>
                                        <th>Armazém</th>
                                        <th>Quantidade</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    ${locations.map(location => `
                                        <tr>
                                            <td>
                                                ${escapeHTML(
                location.name ||
                "Não informado"
            )}
                                            </td>

                                            <td>
                                                ${escapeHTML(
                location.quantity ?? 0
            )}
                                            </td>
                                        </tr>
                                    `).join("")}

                                </tbody>

                            </table>

                        </div>
                    `
            : `
                        <div class="item-panel-empty">
                            Nenhuma localização registrada.
                            As informações serão alimentadas pelas movimentações.
                        </div>
                    `}

            </section>


            <section class="item-panel-section">

                <div class="item-panel-section-heading">
                    <div>
                        <h2>Valores unitários</h2>
                        <p>
                            Valor de referência do item.
                        </p>
                    </div>
                </div>

                <div class="item-panel-info-grid">

                    <div class="item-panel-info-field">

                        <span>Valor unitário</span>

                        <strong>
                            ${item.unitValue !== undefined &&
            item.unitValue !== null
            ? escapeHTML(
                Number(item.unitValue).toLocaleString(
                    "pt-BR",
                    {
                        style: "currency",
                        currency: "BRL"
                    }
                )
            )
            : "Não informado"}
                        </strong>

                    </div>

                </div>

            </section>

        </div>
    `;
}


/* =========================================================
   11. ESTILOS DO PAINEL
========================================================= */

function injectItemPanelStyles() {
    if (document.getElementById("item-panel-styles")) return;

    const style = document.createElement("style");

    style.id = "item-panel-styles";

    style.textContent = `

        .item-panel {
            width: 100%;
            color: var(--text, #263445);
            padding: 24px;
            box-sizing: border-box;
        }

        .item-panel.is-inactive {
            color: #89939f;
        }

        .item-panel-header {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 24px;
            flex-wrap: wrap;
            margin-bottom: 28px;
        }

        .item-panel-back {
            border: 0;
            background: transparent;
            color: var(--blue, #1677FF);
            cursor: pointer;
            font-size: 13px;
            padding: 0;
            margin-bottom: 20px;
        }

        .item-panel-back span {
            margin-right: 8px;
            font-size: 18px;
        }

        .item-panel-title-area {
            display: flex;
            align-items: center;
            gap: 18px;
            flex-wrap: wrap;
        }

        .item-panel-eyebrow {
            color: var(--muted, #718096);
            font-size: 11px;
            letter-spacing: .7px;
        }

        .item-panel-title-line {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }

        .item-panel-title-area h1 {
            margin: 7px 0;
            font-size: 27px;
            font-weight: 650;
        }

        .item-panel-component-marker {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 24px;
            height: 24px;
            border-radius: 6px;
            background: #FFF0DF;
            color: #E98220;
            font-size: 12px;
            font-weight: 700;
        }

        .item-panel-title-area p {
            color: var(--muted, #718096);
            margin: 0;
            font-size: 13px;
        }

        .item-panel-status {
            display: inline-flex;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
        }

        .item-panel-status.active {
            color: #0a9950;
            background: #e5f8ee;
        }

        .item-panel-status.inactive {
            color: #747d88;
            background: #e9edf1;
        }

        .item-panel-actions {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
        }

        .item-panel-button {
            padding: 9px 16px;
            border: 1px solid var(--border, #E8EDF3);
            border-radius: 7px;
            background: white;
            color: var(--text, #263445);
            cursor: pointer;
            font-size: 13px;
        }

        .item-panel-button:hover {
            background: #f5f8fc;
        }

        .item-panel-button.danger {
            color: #d64545;
            border-color: #f1d4d4;
        }

        .item-panel-tabs {
            display: flex;
            gap: 24px;
            border-bottom: 1px solid var(--border, #E8EDF3);
            margin-bottom: 26px;
        }

        .item-panel-tab {
            border: 0;
            border-bottom: 2px solid transparent;
            background: transparent;
            color: var(--muted, #718096);
            cursor: pointer;
            padding: 13px 4px;
            font-size: 14px;
        }

        .item-panel-tab.active {
            color: var(--blue, #1677FF);
            border-bottom-color: var(--blue, #1677FF);
            font-weight: 600;
        }

        .item-panel-tab-content {
            display: none;
        }

        .item-panel-tab-content.active {
            display: block;
        }

        .item-panel-section {
            padding: 22px;
            border: 1px solid var(--border, #E8EDF3);
            border-radius: 10px;
            margin-bottom: 20px;
            background: white;
        }

        .item-panel-section-heading {
            margin-bottom: 20px;
        }

        .item-panel-section-heading h2 {
            font-size: 16px;
            margin: 0 0 5px;
        }

        .item-panel-section-heading p {
            color: var(--muted, #718096);
            font-size: 12px;
            margin: 0;
        }

        .item-panel-info-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 22px;
        }

        .item-panel-info-field {
            display: flex;
            flex-direction: column;
            gap: 7px;
            min-width: 0;
        }

        .item-panel-info-field span {
            color: var(--muted, #718096);
            font-size: 12px;
        }

        .item-panel-info-field strong {
            font-size: 14px;
            font-weight: 550;
            overflow-wrap: anywhere;
        }

        .item-panel-info-field small {
            color: var(--muted, #718096);
            font-weight: 400;
        }

        .item-panel-empty {
            padding: 22px;
            text-align: center;
            color: var(--muted, #718096);
            background: #f8fafc;
            border-radius: 8px;
            font-size: 13px;
        }

        .item-panel-link {
            color: var(--blue, #1677FF);
            overflow-wrap: anywhere;
            font-size: 13px;
        }

        .item-panel-history {
            display: flex;
            flex-direction: column;
            gap: 20px;
        }

        .item-panel-history-entry {
            display: flex;
            align-items: flex-start;
            gap: 12px;
        }

        .item-panel-history-dot {
            width: 9px;
            height: 9px;
            background: var(--blue, #1677FF);
            border-radius: 50%;
            margin-top: 5px;
            flex-shrink: 0;
        }

        .item-panel-history-entry div {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }

        .item-panel-history-entry strong {
            font-size: 13px;
            font-weight: 550;
        }

        .item-panel-history-entry span {
            color: var(--muted, #718096);
            font-size: 11px;
        }

        .item-panel-table-wrapper {
            overflow-x: auto;
        }

        .item-panel-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
        }

        .item-panel-table th,
        .item-panel-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid var(--border, #E8EDF3);
        }

        .item-panel-table th {
            color: var(--muted, #718096);
            font-weight: 500;
        }

        .item-panel.is-inactive .item-panel-section,
        .item-panel.is-inactive .item-panel-button {
            filter: grayscale(1);
        }

        @media (max-width: 700px) {

            .item-panel {
                padding: 16px;
            }

            .item-panel-info-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .item-panel-header {
                align-items: flex-start;
            }

        }

        @media (max-width: 450px) {

            .item-panel-info-grid {
                grid-template-columns: 1fr;
            }

        }

                /* COMPONENTES */

        .item-panel-component-list {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }

        .item-panel-component-item {
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding-left: 18px;
            border-left: 2px solid #E8EDF3;
        }

        .item-panel-component-row {
            display: flex;
            align-items: center;
            gap: 10px;
            min-height: 34px;
        }

        .item-panel-component-row strong {
            color: #263445;
            font-size: 13px;
            font-weight: 550;
        }

        .item-panel-component-marker {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 23px;
            height: 23px;
            flex-shrink: 0;
            border-radius: 6px;
            background: #FFF0DF;
            color: #E98220;
            font-size: 11px;
            font-weight: 700;
        }

        .item-panel-component-inactive {
            color: #89939F;
            font-size: 11px;
        }

    `;

    document.head.appendChild(style);
}


/* =========================================================
   12. RENDERIZAÇÃO PRINCIPAL
========================================================= */

export function renderItemPanel({ type, item, data }) {

    if (!item || !data) {
        return `
            <div class="item-panel-empty">
                Não foi possível carregar os dados deste item.
            </div>
        `;
    }

    injectItemPanelStyles();

    const isPrimary = type === "primary";

    const primary = isPrimary
        ? item
        : data.primaryItems?.find(
            primaryItem =>
                primaryItem.id === getVariablePrimaryId(item)
        );

    const isComponent = isPrimary
        ? item.isComponent === true
        : primary?.isComponent === true;

    const inactive = isItemInactive(item);

    activeTab = "information";

    return `
        <main class="item-panel ${inactive ? "is-inactive" : ""}">

            ${renderHeader(item, type, isComponent)}

            ${!isPrimary
            ? `
                    <nav class="item-panel-tabs">

                        <button
                            type="button"
                            class="item-panel-tab active"
                            data-panel-tab="information"
                        >
                            Informações
                        </button>

                        <button
                            type="button"
                            class="item-panel-tab"
                            data-panel-tab="locations"
                        >
                            Localização e valores
                        </button>

                    </nav>
                `
            : ""}

            ${renderInformationTab(
                item,
                data,
                type,
                primary
            )}

            ${!isPrimary
            ? renderLocationsTab(item)
            : ""}

        </main>
    `;
}


/* =========================================================
   13. EVENTOS DO PAINEL
========================================================= */

const panelHandlers = new WeakMap();


export function initializeItemPanelEvents(
    container,
    callbacks = {}
) {
    if (!container) return;

    const previousHandler = panelHandlers.get(container);

    if (previousHandler) {
        container.removeEventListener(
            "click",
            previousHandler
        );
    }

    const handler = event => {

        const tabButton = event.target.closest(
            "[data-panel-tab]"
        );

        if (tabButton && container.contains(tabButton)) {

            const tab = tabButton.dataset.panelTab;

            activeTab = tab;

            container.querySelectorAll(
                "[data-panel-tab]"
            ).forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.panelTab === tab
                );
            });

            container.querySelectorAll(
                "[data-panel-tab-content]"
            ).forEach(content => {
                content.classList.toggle(
                    "active",
                    content.dataset.panelTabContent === tab
                );
            });

            return;
        }

        const actionButton = event.target.closest(
            "[data-panel-action]"
        );

        if (!actionButton || !container.contains(actionButton)) {
            return;
        }

        const action = actionButton.dataset.panelAction;

        switch (action) {

            case "back":
                callbacks.onBack?.();
                break;

            case "edit":
                callbacks.onEdit?.();
                break;

            case "deactivate":
                callbacks.onDeactivate?.();
                break;

            case "delete":
                callbacks.onDelete?.();
                break;

        }
    };

    container.addEventListener("click", handler);

    panelHandlers.set(container, handler);
}


/* =========================================================
   14. CONSULTA DOS DADOS
========================================================= */

export function getItemPanelData() {
    try {

        const saved = localStorage.getItem(
            ITEM_STORAGE_KEY
        );

        if (!saved) return null;

        return JSON.parse(saved);

    } catch (error) {

        console.error(
            "Erro ao carregar dados do painel:",
            error
        );

        return null;
    }
}